const mongoose = require('mongoose');

const claimAnalysisSchema = new mongoose.Schema(
  {
    claim: { type: mongoose.Schema.Types.ObjectId, ref: 'Claim', required: true },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    riskScore: { type: Number, required: true, min: 0, max: 1 },
    riskCategory: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      required: true,
    },
    modelVersion: { type: String, default: '1.0.0' },
    modelName: { type: String, default: 'RandomForestClassifier' },
    predictions: { type: mongoose.Schema.Types.Mixed },
    featureImportance: [
      {
        feature: String,
        featureLabel: String,
        shapValue: Number,
        impact: { type: String, enum: ['increases_risk', 'decreases_risk', 'neutral'] },
        description: String,
      },
    ],
    explanationSummary: String,
    recommendations: [String],
    flaggedPatterns: [String],
    aiDetectedPatterns: [String],
    isHumanConfirmedFraud: { type: Boolean, default: false },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
  },
  { timestamps: true }
);

module.exports = mongoose.model('ClaimAnalysis', claimAnalysisSchema);
