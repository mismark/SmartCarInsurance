const axios = require('axios');
const ClaimAnalysis = require('../models/ClaimAnalysis');
const Claim = require('../models/Claim');
const ClaimDocument = require('../models/ClaimDocument');
const Assessment = require('../models/Assessment');
const AuditLog = require('../models/AuditLog');
const { success, error } = require('../utils/apiResponse');

// @desc    Trigger AI analysis for a claim
// @route   POST /api/ai/analyze/:claimId
// @access  Claims Officer
const analyzeClaim = async (req, res, next) => {
  try {
    const claim = await Claim.findById(req.params.claimId)
      .populate('customer', 'firstName lastName')
      .populate('vehicle')
      .populate('policy');

    if (!claim) return error(res, 'Claim not found', 404);

    const documents = await ClaimDocument.find({ claim: claim._id });
    const assessments = await Assessment.find({ claim: claim._id });
    const previousClaims = await Claim.countDocuments({
      customer: claim.customer._id,
      _id: { $ne: claim._id },
    });

    const policyAgeMonths = claim.policy
      ? Math.floor((new Date(claim.accidentDate) - new Date(claim.policy.createdAt)) / (1000 * 60 * 60 * 24 * 30))
      : 0;

    const payload = {
      claim_id: claim._id.toString(),
      previous_claims_count: previousClaims,
      policy_age_months: policyAgeMonths,
      estimated_damage_amount: claim.estimatedDamageAmount || 0,
      vehicle_market_value: claim.vehicle?.estimatedValue || 0,
      document_count: documents.length,
      has_police_report: !!claim.policeReportNumber,
      has_third_party: claim.thirdPartyInvolved,
      assessment_count: assessments.length,
      damage_ratio: claim.vehicle?.estimatedValue
        ? (claim.estimatedDamageAmount || 0) / claim.vehicle.estimatedValue
        : 0,
      vehicle_age: new Date().getFullYear() - (claim.vehicle?.year || new Date().getFullYear()),
    };

    let aiResult;
    try {
      const response = await axios.post(`${process.env.AI_SERVICE_URL}/analyze`, payload, { timeout: 30000 });
      aiResult = response.data;
    } catch (aiError) {
      // Graceful fallback if AI service is unavailable
      console.error('AI service unavailable:', aiError.message);
      aiResult = generateFallbackAnalysis(payload);
    }

    const analysis = await ClaimAnalysis.create({
      claim: claim._id,
      requestedBy: req.user._id,
      riskScore: aiResult.risk_score,
      riskCategory: aiResult.risk_category,
      modelVersion: aiResult.model_version || '1.0.0',
      modelName: aiResult.model_name || 'FallbackModel',
      predictions: aiResult.predictions || {},
      featureImportance: aiResult.feature_importance || [],
      explanationSummary: aiResult.explanation_summary || '',
      recommendations: aiResult.recommendations || [],
      flaggedPatterns: aiResult.flagged_patterns || [],
      aiDetectedPatterns: aiResult.detected_patterns || [],
    });

    // Update claim status to ai_analyzed from any reviewable state
    const reviewableStatuses = ['submitted', 'under_review', 'info_submitted', 'assessment_done', 'ai_analyzed'];
    if (reviewableStatuses.includes(claim.status)) {
      claim.status = 'ai_analyzed';
      claim.statusHistory.push({ status: 'ai_analyzed', changedBy: req.user._id, note: `AI risk score: ${aiResult.risk_score.toFixed(2)} (${aiResult.risk_category})` });
      await claim.save();
    }

    await AuditLog.create({ user: req.user._id, action: 'AI_ANALYZE_CLAIM', resource: 'Claim', resourceId: claim._id, details: `Risk: ${aiResult.risk_category}` });
    return success(res, analysis, 'AI analysis completed');
  } catch (err) {
    next(err);
  }
};

// @desc    Detect damaged vehicle components with AI (FR-056)
// @route   POST /api/ai/detect-damage/:claimId
// @access  Assessor, Claims Officer, Admin
const detectDamage = async (req, res, next) => {
  try {
    const claim = await Claim.findById(req.params.claimId)
      .populate('vehicle', 'vehicleType year estimatedValue');
    if (!claim) return error(res, 'Claim not found', 404);

    // Guess accident type from description keywords
    const text = (claim.accidentDescription || '').toLowerCase();
    let accidentType = null;
    if (/rear-?ended|hit from behind|from behind/.test(text)) accidentType = 'rear_ended_by';
    else if (/frontal|head-?on|front collision/.test(text)) accidentType = 'frontal';
    else if (/side|lane|door|fender/.test(text)) accidentType = 'side';
    else if (/roll|overturn/.test(text)) accidentType = 'rollover';
    else if (/fire|burnt/.test(text)) accidentType = 'fire';

    let result;
    try {
      const response = await axios.post(`${process.env.AI_SERVICE_URL}/detect-damage`, {
        claim_id: claim._id.toString(),
        description: claim.accidentDescription || '',
        estimated_damage_amount: claim.estimatedDamageAmount || 0,
        vehicle_type: claim.vehicle?.vehicleType || 'sedan',
        accident_type: accidentType,
      }, { timeout: 30000 });
      result = response.data;
    } catch (aiError) {
      console.error('AI service unavailable for damage detection:', aiError.message);
      result = { damage_detected: false, components: [], note: 'AI service unavailable. Record components manually.' };
    }

    return success(res, result, 'AI damage detection complete');
  } catch (err) {
    next(err);
  }
};

// @desc    Get AI analyses for a claim
// @route   GET /api/ai/claim/:claimId
// @access  Claims Officer, Manager
const getClaimAnalyses = async (req, res, next) => {
  try {
    const analyses = await ClaimAnalysis.find({ claim: req.params.claimId })
      .populate('requestedBy', 'firstName lastName role')
      .sort({ createdAt: -1 });
    return success(res, analyses);
  } catch (err) {
    next(err);
  }
};

// @desc    Get single AI analysis
// @route   GET /api/ai/:id
// @access  Claims Officer, Manager
const getAnalysis = async (req, res, next) => {
  try {
    const analysis = await ClaimAnalysis.findById(req.params.id)
      .populate('requestedBy', 'firstName lastName')
      .populate('claim');
    if (!analysis) return error(res, 'Analysis not found', 404);
    return success(res, analysis);
  } catch (err) {
    next(err);
  }
};

// @desc    Get AI model performance stats
// @route   GET /api/ai/model/performance
// @access  Manager, Admin
const getModelPerformance = async (req, res, next) => {
  try {
    let stats;
    try {
      const response = await axios.get(`${process.env.AI_SERVICE_URL}/model/performance`, { timeout: 10000 });
      stats = response.data;
    } catch (e) {
      stats = { message: 'AI service unavailable', available: false };
    }

    const totalAnalyses = await ClaimAnalysis.countDocuments();
    const byCategory = await ClaimAnalysis.aggregate([
      { $group: { _id: '$riskCategory', count: { $sum: 1 } } },
    ]);

    return success(res, { aiService: stats, totalAnalyses, byCategory });
  } catch (err) {
    next(err);
  }
};

// Fallback rule-based analysis when AI service is unavailable
const generateFallbackAnalysis = (payload) => {
  let riskScore = 0.1;
  const flaggedPatterns = [];
  const recommendations = [];

  if (payload.previous_claims_count >= 3) { riskScore += 0.25; flaggedPatterns.push('Multiple previous claims'); }
  if (payload.damage_ratio > 0.8) { riskScore += 0.2; flaggedPatterns.push('High damage-to-value ratio'); }
  if (payload.document_count < 2) { riskScore += 0.15; flaggedPatterns.push('Insufficient documentation'); }
  if (!payload.has_police_report) { riskScore += 0.1; flaggedPatterns.push('No police report'); }
  if (payload.policy_age_months < 2) { riskScore += 0.15; flaggedPatterns.push('Claim shortly after policy activation'); }

  riskScore = Math.min(riskScore, 1.0);
  const riskCategory = riskScore >= 0.7 ? 'critical' : riskScore >= 0.5 ? 'high' : riskScore >= 0.3 ? 'medium' : 'low';

  if (riskScore >= 0.5) recommendations.push('Request additional documentation', 'Conduct thorough vehicle inspection');
  else recommendations.push('Proceed with standard review');

  return {
    risk_score: Math.round(riskScore * 100) / 100,
    risk_category: riskCategory,
    model_version: 'fallback-1.0',
    model_name: 'RuleBasedFallback',
    feature_importance: [
      { feature: 'previous_claims_count', featureLabel: 'Previous Claims', shapValue: payload.previous_claims_count * 0.05, impact: payload.previous_claims_count > 2 ? 'increases_risk' : 'neutral', description: `Customer has ${payload.previous_claims_count} previous claim(s)` },
      { feature: 'damage_ratio', featureLabel: 'Damage-to-Value Ratio', shapValue: payload.damage_ratio * 0.3, impact: payload.damage_ratio > 0.5 ? 'increases_risk' : 'decreases_risk', description: `Reported damage is ${(payload.damage_ratio * 100).toFixed(0)}% of vehicle value` },
      { feature: 'document_count', featureLabel: 'Supporting Documents', shapValue: payload.document_count * -0.05, impact: payload.document_count >= 3 ? 'decreases_risk' : 'increases_risk', description: `${payload.document_count} document(s) submitted` },
    ],
    explanation_summary: `This claim has a ${riskCategory} risk score of ${(riskScore * 100).toFixed(0)}% based on automated rule-based analysis. ${flaggedPatterns.length > 0 ? 'Flagged: ' + flaggedPatterns.join(', ') + '.' : 'No significant risk patterns detected.'}`,
    recommendations,
    flagged_patterns: flaggedPatterns,
    detected_patterns: flaggedPatterns,
  };
};

module.exports = { analyzeClaim, getClaimAnalyses, getAnalysis, getModelPerformance, detectDamage };
