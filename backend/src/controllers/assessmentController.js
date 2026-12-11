const Assessment = require('../models/Assessment');
const Claim = require('../models/Claim');
const AuditLog = require('../models/AuditLog');
const { generateAssessmentDocument } = require('../utils/assessmentDocument');
const { getRelativePath } = require('../config/multer');
const { success, error } = require('../utils/apiResponse');

// @desc    Create assessment
// @route   POST /api/assessments
// @access  Assessor
const createAssessment = async (req, res, next) => {
  try {
    const {
      claimId, damagedComponents, totalEstimatedRepairCost,
      recommendedAction, assessorNotes,
    } = req.body;

    const claim = await Claim.findById(claimId);
    if (!claim) return error(res, 'Claim not found', 404);

    const photos = req.files ? req.files.map(f => getRelativePath(f)) : [];

    const assessment = await Assessment.create({
      claim: claimId,
      assessor: req.user._id,
      damagedComponents: JSON.parse(damagedComponents || '[]'),
      totalEstimatedRepairCost,
      recommendedAction,
      assessmentPhotos: photos,
      assessorNotes,
      status: 'draft',
    });

    claim.status = 'assessment_pending';
    claim.statusHistory.push({ status: 'assessment_pending', changedBy: req.user._id, note: 'Assessment started' });
    await claim.save();

    await AuditLog.create({ user: req.user._id, action: 'CREATE_ASSESSMENT', resource: 'Assessment', resourceId: assessment._id });
    return success(res, assessment, 'Assessment created', 201);
  } catch (err) {
    next(err);
  }
};

// @desc    Submit assessment
// @route   PUT /api/assessments/:id/submit
// @access  Assessor
const submitAssessment = async (req, res, next) => {
  try {
    const assessment = await Assessment.findById(req.params.id);
    if (!assessment) return error(res, 'Assessment not found', 404);
    if (assessment.assessor.toString() !== req.user._id.toString()) return error(res, 'Not your assessment', 403);

    assessment.status = 'submitted';
    // Apply any body updates
    const { damagedComponents, totalEstimatedRepairCost, recommendedAction, assessorNotes } = req.body;
    if (damagedComponents) assessment.damagedComponents = JSON.parse(damagedComponents);
    if (totalEstimatedRepairCost) assessment.totalEstimatedRepairCost = totalEstimatedRepairCost;
    if (recommendedAction) assessment.recommendedAction = recommendedAction;
    if (assessorNotes) assessment.assessorNotes = assessorNotes;
    await assessment.save();

    const claim = await Claim.findById(assessment.claim);
    if (claim) {
      claim.status = 'assessment_done';
      claim.statusHistory.push({ status: 'assessment_done', changedBy: req.user._id, note: 'Assessment report submitted' });
      await claim.save();
    }

    return success(res, assessment, 'Assessment submitted');
  } catch (err) {
    next(err);
  }
};

// @desc    Update assessment
// @route   PUT /api/assessments/:id
// @access  Assessor
const updateAssessment = async (req, res, next) => {
  try {
    const assessment = await Assessment.findById(req.params.id);
    if (!assessment) return error(res, 'Assessment not found', 404);
    if (assessment.assessor.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return error(res, 'Not authorized', 403);
    }
    if (assessment.status === 'submitted') return error(res, 'Submitted assessment cannot be edited', 400);

    const { damagedComponents, totalEstimatedRepairCost, recommendedAction, assessorNotes } = req.body;
    if (damagedComponents) assessment.damagedComponents = JSON.parse(damagedComponents);
    if (totalEstimatedRepairCost !== undefined) assessment.totalEstimatedRepairCost = totalEstimatedRepairCost;
    if (recommendedAction) assessment.recommendedAction = recommendedAction;
    if (assessorNotes) assessment.assessorNotes = assessorNotes;
    if (req.files?.length) assessment.assessmentPhotos.push(...req.files.map(f => f.path));
    await assessment.save();

    return success(res, assessment, 'Assessment updated');
  } catch (err) {
    next(err);
  }
};

// @desc    Get assessments for a claim
// @route   GET /api/assessments/claim/:claimId
// @access  Private
const getClaimAssessments = async (req, res, next) => {
  try {
    const assessments = await Assessment.find({ claim: req.params.claimId })
      .populate('assessor', 'firstName lastName email')
      .sort({ createdAt: -1 });
    return success(res, assessments);
  } catch (err) {
    next(err);
  }
};

// @desc    Get single assessment
// @route   GET /api/assessments/:id
// @access  Private
const getAssessment = async (req, res, next) => {
  try {
    const assessment = await Assessment.findById(req.params.id)
      .populate('assessor', 'firstName lastName')
      .populate('claim');
    if (!assessment) return error(res, 'Assessment not found', 404);
    return success(res, assessment);
  } catch (err) {
    next(err);
  }
};

// @desc    Download assessment report PDF (FR-055)
// @route   GET /api/assessments/:id/report
// @access  Assessor, Claims Officer, Admin, Manager, Customer (own claim)
const downloadReport = async (req, res, next) => {
  try {
    const assessment = await Assessment.findById(req.params.id)
      .populate('assessor', 'firstName lastName email')
      .populate({
        path: 'claim',
        populate: { path: 'vehicle', select: 'registrationNumber manufacturer model year vehicleType estimatedValue' },
      });

    if (!assessment) return error(res, 'Assessment not found', 404);

    // Customers may only download reports for their own claims
    if (req.user.role === 'customer') {
      const claim = await (require('../models/Claim')).findById(assessment.claim._id).select('customer');
      if (claim.customer.toString() !== req.user._id.toString()) {
        return error(res, 'Not authorized', 403);
      }
    }

    const claim = assessment.claim;
    const vehicle = claim?.vehicle;
    const fileName = `assessment-report-${claim?.claimNumber || assessment._id}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);

    const doc = generateAssessmentDocument(assessment, claim, vehicle, assessment.assessor);
    doc.pipe(res);
    doc.end();
  } catch (err) {
    next(err);
  }
};

module.exports = { createAssessment, submitAssessment, updateAssessment, getClaimAssessments, getAssessment, downloadReport };
