const Application = require('../models/Application');
const Policy = require('../models/Policy');
const PremiumQuote = require('../models/PremiumQuote');
const Vehicle = require('../models/Vehicle');
const sendNotification = require('../utils/sendNotification');
const AuditLog = require('../models/AuditLog');
const { success, error } = require('../utils/apiResponse');

// @desc    Submit application
// @route   POST /api/applications
// @access  Customer, Agent
const submitApplication = async (req, res, next) => {
  try {
    const { vehicleId, productId, quoteId, requestedStartDate } = req.body;

    const quote = await PremiumQuote.findById(quoteId);
    if (!quote || quote.status !== 'active') return error(res, 'Invalid or expired quotation', 400);

    const application = await Application.create({
      customer: req.user._id,
      vehicle: vehicleId,
      product: productId,
      quote: quoteId,
      requestedStartDate,
      submittedBy: req.user._id,
      statusHistory: [{ status: 'submitted', changedBy: req.user._id, note: 'Application submitted' }],
    });

    quote.status = 'used';
    await quote.save();

    await AuditLog.create({ user: req.user._id, action: 'SUBMIT_APPLICATION', resource: 'Application', resourceId: application._id });

    return success(res, application, 'Application submitted successfully', 201);
  } catch (err) {
    next(err);
  }
};

// @desc    Get all applications
// @route   GET /api/applications
// @access  Underwriter, Agent, Admin, Manager
const getApplications = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (req.user.role === 'customer') filter.customer = req.user._id;

    const total = await Application.countDocuments(filter);
    const applications = await Application.find(filter)
      .populate('customer', 'firstName lastName email')
      .populate('vehicle', 'registrationNumber manufacturer model year')
      .populate('product', 'name type')
      .populate('quote')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    return success(res, { applications, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single application
// @route   GET /api/applications/:id
// @access  Private
const getApplication = async (req, res, next) => {
  try {
    const application = await Application.findById(req.params.id)
      .populate('customer', 'firstName lastName email phone')
      .populate('vehicle')
      .populate('product')
      .populate('quote')
      .populate('reviewedBy', 'firstName lastName');

    if (!application) return error(res, 'Application not found', 404);
    if (req.user.role === 'customer' && application.customer._id.toString() !== req.user._id.toString()) {
      return error(res, 'Not authorized', 403);
    }
    return success(res, application);
  } catch (err) {
    next(err);
  }
};

// @desc    Review application (Underwriter)
// @route   PUT /api/applications/:id/review
// @access  Underwriter, Admin
const reviewApplication = async (req, res, next) => {
  try {
    const { decision, reviewNotes, coverageConditions } = req.body;
    const application = await Application.findById(req.params.id).populate('customer', 'email firstName');
    if (!application) return error(res, 'Application not found', 404);
    if (!['submitted', 'under_review'].includes(application.status)) {
      return error(res, 'Application is not in a reviewable state', 400);
    }

    application.status = decision;
    application.reviewedBy = req.user._id;
    application.reviewedAt = new Date();
    application.reviewNotes = reviewNotes;
    application.coverageConditions = coverageConditions;
    application.statusHistory.push({ status: decision, changedBy: req.user._id, note: reviewNotes });
    await application.save();

    // If approved, generate policy
    if (decision === 'approved') {
      const quote = await PremiumQuote.findById(application.quote);
      const startDate = new Date(application.requestedStartDate);
      const endDate = new Date(startDate);
      endDate.setDate(endDate.getDate() + (quote?.coveragePeriodDays || 365));

      await Policy.create({
        customer: application.customer._id,
        vehicle: application.vehicle,
        product: application.product,
        application: application._id,
        premiumAmount: quote?.calculatedPremium || 0,
        deductibleAmount: quote?.deductibleAmount || 0,
        startDate,
        endDate,
        issuedBy: req.user._id,
        coverageDetails: [],
      });
    }

    await sendNotification({
      userId: application.customer._id,
      title: `Insurance Application ${decision === 'approved' ? 'Approved' : 'Reviewed'}`,
      message: `Your insurance application ${application.applicationNumber} has been ${decision}. ${reviewNotes || ''}`,
      type: decision === 'approved' ? 'policy_issued' : 'claim_status_update',
      relatedResource: 'Application',
      relatedResourceId: application._id,
      emailData: { email: application.customer.email },
    });

    await AuditLog.create({ user: req.user._id, action: 'REVIEW_APPLICATION', resource: 'Application', resourceId: application._id, details: `Decision: ${decision}` });
    return success(res, application, `Application ${decision}`);
  } catch (err) {
    next(err);
  }
};

module.exports = { submitApplication, getApplications, getApplication, reviewApplication };
