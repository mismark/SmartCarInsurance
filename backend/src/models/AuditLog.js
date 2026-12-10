const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    action: { type: String, required: true },
    resource: { type: String, required: true },
    resourceId: mongoose.Schema.Types.ObjectId,
    details: String,
    ipAddress: String,
    userAgent: String,
    oldValue: mongoose.Schema.Types.Mixed,
    newValue: mongoose.Schema.Types.Mixed,
    success: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Audit logs are immutable — disable updates and deletes at schema level
auditLogSchema.pre(['updateOne', 'updateMany', 'findOneAndUpdate', 'deleteOne', 'deleteMany'], function () {
  throw new Error('Audit logs cannot be modified or deleted');
});

module.exports = mongoose.model('AuditLog', auditLogSchema);
