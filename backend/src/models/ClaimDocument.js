const mongoose = require('mongoose');

const claimDocumentSchema = new mongoose.Schema(
  {
    claim: { type: mongoose.Schema.Types.ObjectId, ref: 'Claim', required: true },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    documentType: {
      type: String,
      enum: [
        'accident_photo',
        'police_report',
        'repair_estimate',
        'medical_report',
        'witness_statement',
        'driving_license',
        'vehicle_registration',
        'other',
      ],
      required: true,
    },
    fileName: { type: String, required: true },
    filePath: { type: String, required: true },
    fileSize: Number,
    mimeType: String,
    description: String,
    isVerified: { type: Boolean, default: false },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ClaimDocument', claimDocumentSchema);
