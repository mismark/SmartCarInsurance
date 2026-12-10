const mongoose = require('mongoose');

const insuranceProductSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: ['third_party', 'comprehensive'], required: true },
    description: String,
    coverageDetails: [
      {
        coverageType: String,
        description: String,
        limit: Number,
      },
    ],
    exclusions: [String],
    baseRate: { type: Number, required: true }, // percentage of vehicle value
    minPremium: { type: Number, default: 0 },
    deductibleRate: { type: Number, default: 0 }, // percentage
    minDeductible: { type: Number, default: 0 },
    validityPeriod: { type: Number, default: 365 }, // days
    ratingFactors: {
      ageMultiplier: { type: Boolean, default: true },
      vehicleTypeMultiplier: { type: Boolean, default: true },
      claimsHistoryMultiplier: { type: Boolean, default: true },
    },
    vehicleTypeRates: {
      sedan: { type: Number, default: 1.0 },
      suv: { type: Number, default: 1.1 },
      pickup: { type: Number, default: 1.15 },
      minibus: { type: Number, default: 1.2 },
      bus: { type: Number, default: 1.3 },
      truck: { type: Number, default: 1.35 },
      motorcycle: { type: Number, default: 0.8 },
      other: { type: Number, default: 1.0 },
    },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('InsuranceProduct', insuranceProductSchema);
