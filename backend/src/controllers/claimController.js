const Claim = require('../models/Claim');
const ClaimDocument = require('../models/ClaimDocument');
const Policy = require('../models/Policy');
const sendNotification = require('../utils/sendNotification');
const AuditLog = require('../models/AuditLog');
const User = require('../models/User');
const { getRelativePath } = require('../config/multer');
const { success, error } = require('../utils/apiResponse');

// @desc    Submit claim
// @route   POST /api/claims
// @access  Customer
const submitClaim = async (req, res, next) => {
  try {
    const {
      vehicleId, policyId, accidentDate, accidentTime, accidentLocation,
      accidentDescription, estimatedDamageAmount, thirdPartyInvolved,
      thirdPartyDetails, policeReportNumber, witnessInfo,
    } = req.body;

    // Server-side required-field validation (FR-043)
    const missing = [];
    if (!vehicleId)           missing.push('vehicleId');
    if (!policyId)            missing.push('policyId');
    if (!accidentDate)        missing.push('accidentDate');
    if (!accidentLocation || accidentLocation.trim().length < 3) missing.push('accidentLocation');
    if (!accidentDescription || accidentDescription.trim().length < 20) missing.push('accidentDescription (min 20 chars)');
    if (missing.length) return error(res, `Missing required fields: ${missing.join(', ')}`, 400);

    // Validate policy is active on accident date
    const policy = await Policy.findById(policyId).populate('customer', 'email firstName');
    if (!policy) return error(res, 'Policy not found', 404);
    if (policy.customer._id.toString() !== req.user._id.toString()) return error(res, 'Not your policy', 403);

    const accidentDt = new Date(accidentDate);
    const policyValid = policy.status === 'active' && accidentDt >= policy.startDate && accidentDt <= policy.endDate;

    const claim = await Claim.create({
      customer: req.user._id,
      vehicle: vehicleId,
      policy: policyId,
      accidentDate,
      accidentTime,
      accidentLocation,
      accidentDescription,
      estimatedDamageAmount,
      thirdPartyInvolved,
      thirdPartyDetails,
      policeReportNumber,
      witnessInfo,
      policyValidOnDate: policyValid,
      coverageVerified: policyValid,
      statusHistory: [{ status: 'submitted', changedBy: req.user._id, note: 'Claim submitted by customer' }],
    });

    // Handle uploaded documents
    if (req.files && req.files.length > 0) {
      const docs = req.files.map(f => ({
        claim: claim._id,
        uploadedBy: req.user._id,
        documentType: 'accident_photo',
        fileName: f.originalname,
        filePath: getRelativePath(f),
        fileSize: f.size,
        mimeType: f.mimetype,
      }));
      await ClaimDocument.insertMany(docs);
    }

    // Notify claims officers
    const officers = await User.find({ role: 'claims_officer', isActive: true });
    for (const officer of officers) {
      await sendNotification({
        userId: officer._id,
        title: 'New Claim Submitted',
        message: `Claim ${claim.claimNumber} has been submitted and requires review.`,
        type: 'claim_submitted',
        relatedResource: 'Claim',
        relatedResourceId: claim._id,
      });
    }

    await sendNotification({
      userId: req.user._id,
      title: 'Claim Submitted Successfully',
      message: `Your claim ${claim.claimNumber} has been submitted. We will review it shortly.`,
      type: 'claim_submitted',
      relatedResource: 'Claim',
      relatedResourceId: claim._id,
      emailData: { email: req.user.email },
    });

    await AuditLog.create({ user: req.user._id, action: 'SUBMIT_CLAIM', resource: 'Claim', resourceId: claim._id });
    return success(res, claim, 'Claim submitted successfully', 201);
  } catch (err) {
    next(err);
  }
};

// @desc    Get claims
// @route   GET /api/claims
// @access  Private
const getClaims = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20, search } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (req.user.role === 'customer') filter.customer = req.user._id;

    const total = await Claim.countDocuments(filter);
    const claims = await Claim.find(filter)
      .populate('customer', 'firstName lastName email')
      .populate('vehicle', 'registrationNumber manufacturer model')
      .populate('policy', 'policyNumber status')
      .populate('assignedTo', 'firstName lastName')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    return success(res, { claims, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single claim
// @route   GET /api/claims/:id
// @access  Private
const getClaim = async (req, res, next) => {
  try {
    const claim = await Claim.findById(req.params.id)
      .populate('customer', 'firstName lastName email phone')
      .populate('vehicle')
      .populate('policy')
      .populate('assignedTo', 'firstName lastName email')
      .populate({ path: 'statusHistory.changedBy', select: 'firstName lastName role' });

    if (!claim) return error(res, 'Claim not found', 404);
    if (req.user.role === 'customer' && claim.customer._id.toString() !== req.user._id.toString()) {
      return error(res, 'Not authorized', 403);
    }

    const documents = await ClaimDocument.find({ claim: claim._id });
    return success(res, { claim, documents });
  } catch (err) {
    next(err);
  }
};

// @desc    Upload claim documents
// @route   POST /api/claims/:id/documents
// @access  Customer
const uploadDocuments = async (req, res, next) => {
  try {
    const claim = await Claim.findById(req.params.id);
    if (!claim) return error(res, 'Claim not found', 404);
    if (claim.customer.toString() !== req.user._id.toString()) return error(res, 'Not authorized', 403);
    if (!req.files || req.files.length === 0) return error(res, 'No files uploaded', 400);

    const { documentType = 'other', description } = req.body;
    const docs = req.files.map(f => ({
      claim: claim._id,
      uploadedBy: req.user._id,
      documentType,
      fileName: f.originalname,
      filePath: f.path,
      fileSize: f.size,
      mimeType: f.mimetype,
      description,
    }));
    const created = await ClaimDocument.insertMany(docs);

    // If this was in response to info request, update status
    if (claim.status === 'info_requested') {
      claim.status = 'info_submitted';
      claim.statusHistory.push({ status: 'info_submitted', changedBy: req.user._id, note: 'Additional information submitted' });
      await claim.save();
    }

    return success(res, created, 'Documents uploaded', 201);
  } catch (err) {
    next(err);
  }
};

// @desc    Request additional information
// @route   PUT /api/claims/:id/request-info
// @access  Claims Officer
const requestAdditionalInfo = async (req, res, next) => {
  try {
    const { message } = req.body;
    const claim = await Claim.findById(req.params.id).populate('customer', 'email firstName');
    if (!claim) return error(res, 'Claim not found', 404);

    claim.status = 'info_requested';
    claim.additionalInfoRequest = message;
    claim.assignedTo = req.user._id;
    claim.statusHistory.push({ status: 'info_requested', changedBy: req.user._id, note: message });
    await claim.save();

    await sendNotification({
      userId: claim.customer._id,
      title: 'Additional Information Required',
      message: `Your claim ${claim.claimNumber} requires additional information: ${message}`,
      type: 'claim_info_request',
      relatedResource: 'Claim',
      relatedResourceId: claim._id,
      emailData: { email: claim.customer.email },
    });

    return success(res, claim, 'Information requested from customer');
  } catch (err) {
    next(err);
  }
};

// @desc    Assign claim to officer
// @route   PUT /api/claims/:id/assign
// @access  Admin, Manager
const assignClaim = async (req, res, next) => {
  try {
    const { officerId } = req.body;
    const claim = await Claim.findByIdAndUpdate(req.params.id, { assignedTo: officerId, status: 'under_review' }, { new: true });
    if (!claim) return error(res, 'Claim not found', 404);
    await AuditLog.create({ user: req.user._id, action: 'ASSIGN_CLAIM', resource: 'Claim', resourceId: claim._id });
    return success(res, claim, 'Claim assigned');
  } catch (err) {
    next(err);
  }
};

module.exports = { submitClaim, getClaims, getClaim, uploadDocuments, requestAdditionalInfo, assignClaim };
