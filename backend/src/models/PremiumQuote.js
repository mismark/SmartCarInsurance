const mongoose = require('mongoose');

const premiumQuoteSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'InsuranceProduct', required: true },
    vehicleValue: { type: Number, required: true },
    baseRate: Number,
    vehicleTypeMultiplier: Number,
    ageMultiplier: Number,
    claimsHistoryMultiplier: Number,
    calculatedPremium: { type: Number, required: true },
    deductibleAmount: Number,
    coveragePeriodDays: Number,
    startDate: Date,
    endDate: Date,
    validUntil: { type: Date },
    status: { type: String, enum: ['active', 'used', 'expired'], default: 'active' },
    breakdown: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PremiumQuote', premiumQuoteSchema);
