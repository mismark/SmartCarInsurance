const ClaimDecision = require('../models/ClaimDecision');
const Claim = require('../models/Claim');
const ClaimAnalysis = require('../models/ClaimAnalysis');
const Assessment = require('../models/Assessment');
const Policy = require('../models/Policy');
const sendNotification = require('../utils/sendNotification');
const AuditLog = require('../models/AuditLog');
const { success, error } = require('../utils/apiResponse');

// @desc    Record claim decision
// @route   POST /api/decisions
// @access  Claims Officer
const recordDecision = async (req, res, next) => {
  try {
    const { claimId, decision, reason, approvedAmount, aiAnalysisId, humanOverrideOfAI, humanOverrideReason } = req.body;

    const claim = await Claim.findById(claimId).populate('customer', 'email firstName');
    if (!claim) return error(res, 'Claim not found', 404);

    // Must have a documented reason
    if (!reason || reason.trim().length < 5) {
      return error(res, 'A documented reason is required for every decision', 400);
    }

    // AI must not automatically decide — require explicit human confirmation
    const aiAnalysis = aiAnalysisId ? await ClaimAnalysis.findById(aiAnalysisId) : null;

    let aiScore = null;
    let override = false;
    if (aiAnalysis) {
      aiScore = aiAnalysis.riskScore;
      // If approving despite high/critical AI risk, require override reason
      if (['high', 'critical'].includes(aiAnalysis.riskCategory) && decision === 'approved') {
        if (!humanOverrideReason) {
          return error(res, 'Approval despite high AI risk requires a human override reason', 400);
        }
        override = true;
      }
      if (['low', 'medium'].includes(aiAnalysis.riskCategory) && decision === 'rejected' && humanOverrideReason) {
        override = true;
      }
    }

    if (decision === 'approved') {
      // Calculate approved amount respecting policy coverage and deductible
      const assessments = await Assessment.find({ claim: claim._id, status: 'submitted' });
      const assessmentTotal = assessments.reduce(
        (sum, a) => sum + (a.totalEstimatedRepairCost || 0), 0
      );
      const claimAmount = approvedAmount || claim.estimatedDamageAmount || assessmentTotal;
      const policy = await Policy.findById(claim.policy);
      const deductible = policy?.deductibleAmount || 0;
      const coverageLimit = policy?.coverageLimit || Infinity;
      const finalAmount = Math.min(Math.max(claimAmount - deductible, 0), coverageLimit);

      await ClaimDecision.create({
        claim: claim._id,
        decidedBy: req.user._id,
        decision: 'approved',
        reason,
        approvedAmount: finalAmount,
        deductibleApplied: deductible,
        aiAnalysisRef: aiAnalysis?._id,
        aiScoreAtDecision: aiScore,
        humanOverrideOfAI: override,
        humanOverrideReason: humanOverrideReason || (override ? reason : null),
        appealDeadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      });

      claim.status = 'approved';
      claim.statusHistory.push({ status: 'approved', changedBy: req.user._id, note: reason });
      await claim.save();

      await sendNotification({
        userId: claim.customer._id,
        title: 'Claim Approved',
        message: `Your claim ${claim.claimNumber} has been approved for ${finalAmount} ETB. Reason: ${reason}`,
        type: 'claim_approved',
        relatedResource: 'Claim',
        relatedResourceId: claim._id,
      });
    } else if (decision === 'rejected') {
      await ClaimDecision.create({
        claim: claim._id,
        decidedBy: req.user._id,
        decision: 'rejected',
        reason,
        aiAnalysisRef: aiAnalysis?._id,
        aiScoreAtDecision: aiScore,
        humanOverrideOfAI: override,
        appealDeadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      });

      claim.status = 'rejected';
      claim.statusHistory.push({ status: 'rejected', changedBy: req.user._id, note: reason });
      await claim.save();

      await sendNotification({
        userId: claim.customer._id,
        title: 'Claim Rejected',
        message: `Your claim ${claim.claimNumber} was rejected. Reason: ${reason}. You may appeal within 30 days.`,
        type: 'claim_rejected',
        relatedResource: 'Claim',
        relatedResourceId: claim._id,
      });
    } else if (decision === 'escalated') {
      await ClaimDecision.create({
        claim: claim._id,
        decidedBy: req.user._id,
        decision: 'escalated',
        reason,
        aiAnalysisRef: aiAnalysis?._id,
        aiScoreAtDecision: aiScore,
      });
      claim.status = 'under_review';
      claim.statusHistory.push({ status: 'under_review', changedBy: req.user._id, note: `Escalated: ${reason}` });
      await claim.save();
    }

    await AuditLog.create({ user: req.user._id, action: `CLAIM_DECISION_${decision.toUpperCase()}`, resource: 'Claim', resourceId: claim._id, details: reason });
    return success(res, claim, `Claim ${decision}`);
  } catch (err) {
    next(err);
  }
};

// @desc    Get decision history for a claim
// @route   GET /api/decisions/claim/:claimId
// @access  Private
const getClaimDecisions = async (req, res, next) => {
  try {
    const decisions = await ClaimDecision.find({ claim: req.params.claimId })
      .populate('decidedBy', 'firstName lastName role')
      .sort({ createdAt: -1 });
    return success(res, decisions);
  } catch (err) {
    next(err);
  }
};

module.exports = { recordDecision, getClaimDecisions };
