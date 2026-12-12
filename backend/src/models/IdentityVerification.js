const mongoose = require('mongoose');

const identityVerificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },

    // Document details
    documentType: {
      type: String,
      enum: ['national_id', 'driving_licence', 'passport', 'visa', 'refugee_id'],
      required: true,
    },
    documentNumber: { type: String, required: true, trim: true }, // e.g. FIN number, licence number
    issuedBy: { type: String, trim: true },   // issuing authority / country
    issueDate: Date,
    expiryDate: Date,

    // Document images (Cloudinary URLs or local paths)
    frontImage: { type: String },   // front side of the document
    backImage: { type: String },    // back side of the document

    // Phone OTP
    phone: { type: String, trim: true },          // phone number OTP was sent to
    otpHash: { type: String },                    // SHA-256 hash of the 6-digit OTP
    otpExpire: Date,
    otpVerified: { type: Boolean, default: false },
    otpAttempts: { type: Number, default: 0 },

    // Overall verification status
    status: {
      type: String,
      enum: ['pending', 'otp_pending', 'otp_verified', 'approved', 'rejected'],
      default: 'pending',
    },

    // Admin review
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
    rejectionReason: String,
  },
  { timestamps: true }
);

module.exports = mongoose.model('IdentityVerification', identityVerificationSchema);
