const mongoose = require('mongoose');

const policySchema = new mongoose.Schema(
  {
    policyNumber: { type: String, unique: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'InsuranceProduct', required: true },
    application: { type: mongoose.Schema.Types.ObjectId, ref: 'Application' },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment' },
    premiumAmount: { type: Number, required: true },
    deductibleAmount: { type: Number, default: 0 },
    coverageLimit: Number,
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ['active', 'expired', 'cancelled', 'suspended'],
      default: 'active',
    },
    coverageDetails: [
      {
        coverageType: String,
        description: String,
        limit: Number,
      },
    ],
    exclusions: [String],
    policyDocument: String,
    issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    cancelledAt: Date,
    cancellationReason: String,
    renewedFrom: { type: mongoose.Schema.Types.ObjectId, ref: 'Policy' },
    expiryNotificationSent: { type: Boolean, default: false },
  },
  { timestamps: true }
);

policySchema.pre('save', async function (next) {
  if (!this.policyNumber) {
    const count = await this.constructor.countDocuments();
    this.policyNumber = `POL-${new Date().getFullYear()}-${String(count + 1).padStart(6, '0')}`;
  }
  next();
});

policySchema.virtual('isExpired').get(function () {
  return new Date() > this.endDate;
});

module.exports = mongoose.model('Policy', policySchema);
