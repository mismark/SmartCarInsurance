const ClaimDecision = require('../models/ClaimDecision');
const Claim = require('../models/Claim');
const ClaimAnalysis = require('../models/ClaimAnalysis');
const Assessment = require('../models/Assessment');
const Policy = require('../models/Policy');
const User = require('../models/User');
const sendNotification = require('../utils/sendNotification');
const AuditLog = require('../models/AuditLog');
const { success, error } = require('../utils/apiResponse');

// @desc    Appeal a rejected claim (FR-079)
// @route   POST /api/claims/:id/appeal
// @access  Customer (claim owner)
const appealClaim = async (req, res, next) => {
  try {
    const { reason } = req.body;
    if (!reason || reason.trim().length < 10) {
      return error(res, 'An appeal reason of at least 10 characters is required', 400);
    }

    const claim = await Claim.findById(req.params.id).populate('customer', 'email firstName');
    if (!claim) return error(res, 'Claim not found', 404);
    if (claim.customer._id.toString() !== req.user._id.toString()) {
      return error(res, 'Not authorized to appeal this claim', 403);
    }
    if (claim.status !== 'rejected') {
      return error(res, 'Only rejected claims can be appealed', 400);
    }

    // Validate the appeal window from the latest rejection decision
    const rejection = await ClaimDecision.findOne({ claim: claim._id, decision: 'rejected' }).sort({ createdAt: -1 });
    if (!rejection) return error(res, 'No rejection decision found for this claim', 400);

    const deadline = rejection.appealDeadline || new Date(rejection.createdAt.getTime() + 30 * 24 * 60 * 60 * 1000);
    if (new Date() > deadline) {
      return error(res, `The appeal window for this claim closed on ${deadline.toISOString().split('T')[0]}`, 400);
    }

    // Prevent duplicate appeals while under reconsideration
    const pendingAppeal = await ClaimDecision.findOne({ claim: claim._id, decision: 'escalated', isAppeal: true, decisionDate: { $gte: rejection.createdAt } });
    if (pendingAppeal) {
      return error(res, 'An appeal for this claim is already under reconsideration', 400);
    }

    // Record the appeal as a decision entry linked to the original rejection
    await ClaimDecision.create({
      claim: claim._id,
      decidedBy: req.user._id,
      decision: 'escalated',
      reason: `CUSTOMER APPEAL: ${reason}`,
      isAppeal: true,
      originalDecision: rejection._id,
    });

    claim.status = 'under_review';
    claim.additionalInfoResponse = reason;
    claim.statusHistory.push({ status: 'under_review', changedBy: req.user._id, note: `Claim appealed by customer: ${reason}` });
    await claim.save();

    // Notify claims officers for reconsideration
    const officers = await User.find({ role: 'claims_officer', isActive: true });
    for (const officer of officers) {
      await sendNotification({
        userId: officer._id,
        title: 'Claim Appeal Received',
        message: `Claim ${claim.claimNumber} has been appealed by the customer and requires reconsideration.`,
        type: 'claim_submitted',
        relatedResource: 'Claim',
        relatedResourceId: claim._id,
      });
    }

    await sendNotification({
      userId: claim.customer._id,
      title: 'Appeal Submitted',
      message: `Your appeal for claim ${claim.claimNumber} has been received. A claims officer will reconsider the decision.`,
      type: 'claim_status_update',
      relatedResource: 'Claim',
      relatedResourceId: claim._id,
      emailData: { email: claim.customer.email },
    });

    await AuditLog.create({ user: req.user._id, action: 'APPEAL_CLAIM', resource: 'Claim', resourceId: claim._id, details: reason });

    return success(res, claim, 'Appeal submitted for reconsideration', 201);
  } catch (err) {
    next(err);
  }
};

// @desc    Record claim decision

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
        emailData: { email: claim.customer.email },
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
        emailData: { email: claim.customer.email },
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
    // If caller is a customer, verify they own the claim (data-privacy guard)
    if (req.user.role === 'customer') {
      const claim = await Claim.findById(req.params.claimId).select('customer');
      if (!claim) return error(res, 'Claim not found', 404);
      if (claim.customer.toString() !== req.user._id.toString()) {
        return error(res, 'Not authorized to view decisions for this claim', 403);
      }
    }

    const decisions = await ClaimDecision.find({ claim: req.params.claimId })
      .populate('decidedBy', 'firstName lastName role')
      .sort({ createdAt: -1 });
    return success(res, decisions);
  } catch (err) {
    next(err);
  }
};

module.exports = { recordDecision, getClaimDecisions, appealClaim };
