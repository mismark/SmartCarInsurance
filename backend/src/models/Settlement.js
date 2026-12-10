const mongoose = require('mongoose');

const settlementSchema = new mongoose.Schema(
  {
    claim: { type: mongoose.Schema.Types.ObjectId, ref: 'Claim', required: true },
    decision: { type: mongoose.Schema.Types.ObjectId, ref: 'ClaimDecision' },
    approvedAmount: { type: Number, required: true },
    deductibleAmount: Number,
    finalPaymentAmount: { type: Number, required: true },
    paymentMethod: {
      type: String,
      enum: ['bank_transfer', 'mobile_money', 'cheque', 'cash'],
      required: true,
    },
    recipientType: { type: String, enum: ['customer', 'garage'], default: 'customer' },
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    recipientGarage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Garage',
    },
    garage: { type: mongoose.Schema.Types.ObjectId, ref: 'Garage' },
    settlementDate: { type: Date, default: Date.now },
    processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    transactionReference: { type: String, unique: true },
    status: {
      type: String,
      enum: ['pending', 'processed', 'failed'],
      default: 'pending',
    },
    settlementReport: String,
    notes: String,
  },
  { timestamps: true }
);

settlementSchema.pre('save', async function (next) {
  if (!this.transactionReference) {
    // Generate a unique reference with collision retry (up to 5 attempts)
    for (let attempt = 0; attempt < 5; attempt++) {
      const ref = `STL-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      const exists = await this.constructor.findOne({ transactionReference: ref });
      if (!exists) {
        this.transactionReference = ref;
        break;
      }
    }
    if (!this.transactionReference) {
      return next(new Error('Failed to generate a unique settlement reference after 5 attempts'));
    }
  }
  next();
});

module.exports = mongoose.model('Settlement', settlementSchema);
