const Payment = require('../models/Payment');
const Policy = require('../models/Policy');
const Application = require('../models/Application');
const sendNotification = require('../utils/sendNotification');
const AuditLog = require('../models/AuditLog');
const { generateReceiptDocument } = require('../utils/receiptDocument');
const { success, error } = require('../utils/apiResponse');

// @desc    Record premium payment
// @route   POST /api/payments
// @access  Customer, Finance Officer
const recordPayment = async (req, res, next) => {
  try {
    const { applicationId, amount, paymentMethod, providerReference, paymentDate } = req.body;
    const application = await Application.findById(applicationId);
    if (!application) return error(res, 'Application not found', 404);
    if (application.status !== 'approved') return error(res, 'Application must be approved before payment', 400);

    const payment = await Payment.create({
      customer: req.user._id,
      application: applicationId,
      amount,
      paymentMethod,
      providerReference,
      paymentDate: paymentDate || new Date(),
      status: 'pending',
      paymentType: 'premium',
    });

    await AuditLog.create({ user: req.user._id, action: 'RECORD_PAYMENT', resource: 'Payment', resourceId: payment._id });
    return success(res, payment, 'Payment recorded, awaiting verification', 201);
  } catch (err) {
    next(err);
  }
};

// @desc    Verify payment and activate policy
// @route   PUT /api/payments/:id/verify
// @access  Finance Officer, Admin
const verifyPayment = async (req, res, next) => {
  try {
    const { notes } = req.body;
    const payment = await Payment.findById(req.params.id).populate({ path: 'application', populate: { path: 'customer', select: 'email firstName' } });
    if (!payment) return error(res, 'Payment not found', 404);
    if (payment.status !== 'pending') return error(res, 'Payment already processed', 400);

    payment.status = 'verified';
    payment.verifiedBy = req.user._id;
    payment.verifiedAt = new Date();
    payment.notes = notes;
    payment.receiptNumber = `RCP-${Date.now()}`;
    await payment.save();

    // Activate the policy
    const policy = await Policy.findOne({ application: payment.application._id });
    if (policy) {
      policy.payment = payment._id;
      policy.status = 'active';
      await policy.save();
      payment.policy = policy._id;
      await payment.save();
    }

    await sendNotification({
      userId: payment.application.customer._id,
      title: 'Payment Verified',
      message: `Your payment of ${payment.amount} ETB has been verified. Your policy is now active.`,
      type: 'payment_verified',
      relatedResource: 'Payment',
      relatedResourceId: payment._id,
      emailData: { email: payment.application.customer.email },
    });

    await AuditLog.create({ user: req.user._id, action: 'VERIFY_PAYMENT', resource: 'Payment', resourceId: payment._id });
    return success(res, payment, 'Payment verified and policy activated');
  } catch (err) {
    next(err);
  }
};

// @desc    Get payments
// @route   GET /api/payments
// @access  Finance Officer, Admin
const getPayments = async (req, res, next) => {
  try {
    const { status, type, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (type) filter.paymentType = type;
    if (req.user.role === 'customer') filter.customer = req.user._id;

    const total = await Payment.countDocuments(filter);
    const payments = await Payment.find(filter)
      .populate('customer', 'firstName lastName email')
      .populate('application', 'applicationNumber')
      .populate('policy', 'policyNumber')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    return success(res, { payments, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single payment
// @route   GET /api/payments/:id
// @access  Private
const getPayment = async (req, res, next) => {
  try {
    const payment = await Payment.findById(req.params.id)
      .populate('customer', 'firstName lastName email')
      .populate('verifiedBy', 'firstName lastName');
    if (!payment) return error(res, 'Payment not found', 404);
    return success(res, payment);
  } catch (err) {
    next(err);
  }
};

module.exports = { recordPayment, verifyPayment, getPayments, getPayment, downloadReceipt };

// @desc    Download payment receipt PDF (FR-035)
// @route   GET /api/payments/:id/receipt
// @access  Private (owner or staff)
async function downloadReceipt(req, res, next) {
  try {
    const payment = await Payment.findById(req.params.id)
      .populate('customer', 'firstName lastName email phone')
      .populate('verifiedBy', 'firstName lastName')
      .populate({ path: 'policy', populate: { path: 'product', select: 'name' } });

    if (!payment) return error(res, 'Payment not found', 404);

    // Customers can only download their own receipts
    if (req.user.role === 'customer' && payment.customer._id.toString() !== req.user._id.toString()) {
      return error(res, 'Not authorized', 403);
    }
    if (payment.status !== 'verified') return error(res, 'Receipt only available for verified payments', 400);

    const fileName = `receipt-${payment.receiptNumber || payment.transactionReference}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);

    const doc = generateReceiptDocument(payment, payment.customer, payment.policy);
    doc.pipe(res);
    doc.end();
  } catch (err) {
    next(err);
  }
}
