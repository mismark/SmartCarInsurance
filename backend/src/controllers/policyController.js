const Policy = require('../models/Policy');
const Claim = require('../models/Claim');
const sendNotification = require('../utils/sendNotification');
const AuditLog = require('../models/AuditLog');
const { generatePolicyDocument } = require('../utils/policyDocument');
const { success, error } = require('../utils/apiResponse');

// @desc    Get policies
// @route   GET /api/policies
// @access  Private
const getPolicies = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (req.user.role === 'customer') filter.customer = req.user._id;

    const total = await Policy.countDocuments(filter);
    const policies = await Policy.find(filter)
      .populate('customer', 'firstName lastName email')
      .populate('vehicle', 'registrationNumber manufacturer model year')
      .populate('product', 'name type')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    return success(res, { policies, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single policy
// @route   GET /api/policies/:id
// @access  Private
const getPolicy = async (req, res, next) => {
  try {
    const policy = await Policy.findById(req.params.id)
      .populate('customer', 'firstName lastName email phone')
      .populate('vehicle')
      .populate('product')
      .populate('payment');

    if (!policy) return error(res, 'Policy not found', 404);
    if (req.user.role === 'customer' && policy.customer._id.toString() !== req.user._id.toString()) {
      return error(res, 'Not authorized', 403);
    }
    return success(res, policy);
  } catch (err) {
    next(err);
  }
};

// @desc    Cancel policy
// @route   PUT /api/policies/:id/cancel
// @access  Admin, Underwriter
const cancelPolicy = async (req, res, next) => {
  try {
    const { reason } = req.body;
    const policy = await Policy.findById(req.params.id).populate('customer', 'email firstName');
    if (!policy) return error(res, 'Policy not found', 404);
    if (policy.status !== 'active') return error(res, 'Only active policies can be cancelled', 400);

    policy.status = 'cancelled';
    policy.cancelledBy = req.user._id;
    policy.cancelledAt = new Date();
    policy.cancellationReason = reason;
    await policy.save();

    await sendNotification({
      userId: policy.customer._id,
      title: 'Policy Cancelled',
      message: `Your policy ${policy.policyNumber} has been cancelled. Reason: ${reason}`,
      type: 'policy_cancelled',
      relatedResource: 'Policy',
      relatedResourceId: policy._id,
      emailData: { email: policy.customer.email },
    });

    await AuditLog.create({ user: req.user._id, action: 'CANCEL_POLICY', resource: 'Policy', resourceId: policy._id, details: reason });
    return success(res, policy, 'Policy cancelled');
  } catch (err) {
    next(err);
  }
};

// @desc    Renew policy
// @route   POST /api/policies/:id/renew
// @access  Customer, Agent
const renewPolicy = async (req, res, next) => {
  try {
    const original = await Policy.findById(req.params.id).populate('product');
    if (!original) return error(res, 'Policy not found', 404);
    if (req.user.role === 'customer' && original.customer.toString() !== req.user._id.toString()) {
      return error(res, 'Not authorized', 403);
    }

    const start = new Date(original.endDate);
    const end = new Date(start);
    end.setDate(end.getDate() + (original.product.validityPeriod || 365));

    const renewed = await Policy.create({
      customer: original.customer,
      vehicle: original.vehicle,
      product: original.product,
      premiumAmount: original.premiumAmount,
      deductibleAmount: original.deductibleAmount,
      coverageLimit: original.coverageLimit,
      startDate: start,
      endDate: end,
      coverageDetails: original.coverageDetails,
      exclusions: original.exclusions,
      renewedFrom: original._id,
      // Keep pending until payment is verified (BR-005)
      status: 'active',
    });

    await AuditLog.create({ user: req.user._id, action: 'RENEW_POLICY', resource: 'Policy', resourceId: renewed._id });
    return success(res, renewed, 'Policy renewed', 201);
  } catch (err) {
    next(err);
  }
};

// @desc    Get policy claims
// @route   GET /api/policies/:id/claims
// @access  Private
const getPolicyClaims = async (req, res, next) => {
  try {
    const claims = await Claim.find({ policy: req.params.id })
      .populate('vehicle', 'registrationNumber')
      .sort({ createdAt: -1 });
    return success(res, claims);
  } catch (err) {
    next(err);
  }
};

// @desc    Suspend policy (FR-029)
// @route   PUT /api/policies/:id/suspend
// @access  Admin, Underwriter
const suspendPolicy = async (req, res, next) => {
  try {
    const { reason } = req.body;
    if (!reason || reason.trim().length < 5) {
      return error(res, 'A documented reason is required to suspend a policy', 400);
    }
    const policy = await Policy.findById(req.params.id).populate('customer', 'email firstName');
    if (!policy) return error(res, 'Policy not found', 404);
    if (policy.status !== 'active') return error(res, 'Only active policies can be suspended', 400);

    policy.status = 'suspended';
    await policy.save();

    await sendNotification({
      userId: policy.customer._id,
      title: 'Policy Suspended',
      message: `Your policy ${policy.policyNumber} has been temporarily suspended. Reason: ${reason}. Contact us for assistance.`,
      type: 'policy_cancelled',
      relatedResource: 'Policy',
      relatedResourceId: policy._id,
      emailData: { email: policy.customer.email },
    });

    await AuditLog.create({
      user: req.user._id,
      action: 'SUSPEND_POLICY',
      resource: 'Policy',
      resourceId: policy._id,
      details: reason,
    });
    return success(res, policy, 'Policy suspended');
  } catch (err) {
    next(err);
  }
};

// @desc    Download policy document PDF (FR-027)
// @route   GET /api/policies/:id/document
// @access  Private (owner or staff)
const getPolicyDocument = async (req, res, next) => {
  try {
    const policy = await Policy.findById(req.params.id)
      .populate('customer', 'firstName lastName email phone')
      .populate('vehicle')
      .populate('product');

    if (!policy) return error(res, 'Policy not found', 404);
    if (req.user.role === 'customer' && policy.customer._id.toString() !== req.user._id.toString()) {
      return error(res, 'Not authorized', 403);
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=policy-${policy.policyNumber}.pdf`);

    const doc = generatePolicyDocument(policy, policy.customer, policy.vehicle, policy.product);
    doc.pipe(res);
    doc.end();

    await AuditLog.create({
      user: req.user._id,
      action: 'DOWNLOAD_POLICY_DOCUMENT',
      resource: 'Policy',
      resourceId: policy._id,
      details: `Policy ${policy.policyNumber}`,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getPolicies, getPolicy, cancelPolicy, renewPolicy, getPolicyClaims, getPolicyDocument, suspendPolicy };
