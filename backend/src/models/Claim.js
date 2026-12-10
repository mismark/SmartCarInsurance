const mongoose = require('mongoose');

const claimSchema = new mongoose.Schema(
  {
    claimNumber: { type: String, unique: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
    policy: { type: mongoose.Schema.Types.ObjectId, ref: 'Policy', required: true },
    accidentDate: { type: Date, required: true },
    accidentTime: String,
    accidentLocation: { type: String, required: true },
    accidentDescription: { type: String, required: true },
    estimatedDamageAmount: Number,
    thirdPartyInvolved: { type: Boolean, default: false },
    thirdPartyDetails: {
      name: String,
      contact: String,
      vehicleInfo: String,
      insuranceInfo: String,
    },
    policeReportNumber: String,
    witnessInfo: String,
    status: {
      type: String,
      enum: [
        'submitted',
        'under_review',
        'info_requested',
        'info_submitted',
        'ai_analyzed',
        'assessment_pending',
        'assessment_done',
        'approved',
        'rejected',
        'settled',
        'closed',
      ],
      default: 'submitted',
    },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    statusHistory: [
      {
        status: String,
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        changedAt: { type: Date, default: Date.now },
        note: String,
      },
    ],
    additionalInfoRequest: String,
    additionalInfoResponse: String,
    policyValidOnDate: { type: Boolean },
    coverageVerified: { type: Boolean },
  },
  { timestamps: true }
);

claimSchema.pre('save', async function (next) {
  if (!this.claimNumber) {
    const count = await this.constructor.countDocuments();
    this.claimNumber = `CLM-${new Date().getFullYear()}-${String(count + 1).padStart(6, '0')}`;
  }
  next();
});

module.exports = mongoose.model('Claim', claimSchema);
