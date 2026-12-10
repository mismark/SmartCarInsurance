const mongoose = require('mongoose');

const assessmentSchema = new mongoose.Schema(
  {
    claim: { type: mongoose.Schema.Types.ObjectId, ref: 'Claim', required: true },
    assessor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    assessmentDate: { type: Date, default: Date.now },
    damagedComponents: [
      {
        component: String,
        severity: { type: String, enum: ['minor', 'moderate', 'severe', 'total_loss'] },
        estimatedRepairCost: Number,
        aiDetected: { type: Boolean, default: false },
        assessorConfirmed: { type: Boolean, default: true },
        notes: String,
      },
    ],
    totalEstimatedRepairCost: Number,
    recommendedAction: {
      type: String,
      enum: ['repair', 'replace', 'total_loss', 'further_inspection'],
    },
    assessmentPhotos: [String],
    aiDamageFindings: { type: mongoose.Schema.Types.Mixed },
    assessorNotes: String,
    reportDocument: String,
    status: { type: String, enum: ['draft', 'submitted'], default: 'draft' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Assessment', assessmentSchema);
