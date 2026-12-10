const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: {
      type: String,
      enum: [
        'policy_issued',
        'policy_renewed',
        'policy_expiring',
        'policy_cancelled',
        'claim_submitted',
        'claim_status_update',
        'claim_approved',
        'claim_rejected',
        'claim_info_request',
        'settlement_processed',
        'payment_verified',
        'vehicle_verified',
        'general',
      ],
      default: 'general',
    },
    relatedResource: String,
    relatedResourceId: mongoose.Schema.Types.ObjectId,
    isRead: { type: Boolean, default: false },
    readAt: Date,
    channels: { type: [String], default: ['in_app'] },
    emailSent: { type: Boolean, default: false },
    smsSent: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Notification', notificationSchema);
