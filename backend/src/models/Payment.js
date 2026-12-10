const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    transactionReference: { type: String, unique: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    application: { type: mongoose.Schema.Types.ObjectId, ref: 'Application' },
    policy: { type: mongoose.Schema.Types.ObjectId, ref: 'Policy' },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'ETB' },
    paymentMethod: {
      type: String,
      enum: ['bank_transfer', 'mobile_money', 'cash', 'cheque', 'online'],
      required: true,
    },
    paymentType: { type: String, enum: ['premium', 'settlement'], default: 'premium' },
    status: {
      type: String,
      enum: ['pending', 'verified', 'failed', 'refunded'],
      default: 'pending',
    },
    paymentDate: { type: Date, default: Date.now },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: Date,
    receiptNumber: String,
    receiptDocument: String,
    notes: String,
    providerReference: String,
  },
  { timestamps: true }
);

paymentSchema.pre('save', async function (next) {
  if (!this.transactionReference) {
    this.transactionReference = `TXN-${Date.now()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
  }
  next();
});

module.exports = mongoose.model('Payment', paymentSchema);
