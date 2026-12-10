const mongoose = require('mongoose');

const claimDecisionSchema = new mongoose.Schema(
  {
    claim: { type: mongoose.Schema.Types.ObjectId, ref: 'Claim', required: true },
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    decision: {
      type: String,
      enum: ['approved', 'rejected', 'info_requested', 'escalated'],
      required: true,
    },
    reason: { type: String, required: true },
    approvedAmount: Number,
    coverageApplied: String,
    deductibleApplied: Number,
    aiAnalysisRef: { type: mongoose.Schema.Types.ObjectId, ref: 'ClaimAnalysis' },
    aiScoreAtDecision: Number,
    humanOverrideOfAI: { type: Boolean, default: false },
    humanOverrideReason: String,
    decisionDate: { type: Date, default: Date.now },
    appealDeadline: Date,
    isAppeal: { type: Boolean, default: false },
    originalDecision: { type: mongoose.Schema.Types.ObjectId, ref: 'ClaimDecision' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ClaimDecision', claimDecisionSchema);
