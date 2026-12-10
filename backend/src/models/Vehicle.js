const mongoose = require('mongoose');

const vehicleSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    registrationNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    manufacturer: { type: String, required: true, trim: true },
    model: { type: String, required: true, trim: true },
    year: { type: Number, required: true },
    vehicleType: {
      type: String,
      enum: ['sedan', 'suv', 'pickup', 'minibus', 'bus', 'truck', 'motorcycle', 'other'],
      required: true,
    },
    engineNumber: { type: String, trim: true },
    chassisNumber: { type: String, trim: true },
    color: String,
    fuelType: { type: String, enum: ['petrol', 'diesel', 'electric', 'hybrid', 'other'] },
    seatingCapacity: Number,
    estimatedValue: { type: Number, required: true },
    photos: [String],
    registrationDocument: String,
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending',
    },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: Date,
    verificationNotes: String,
    registeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Vehicle', vehicleSchema);
