const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    nationalId: { type: String, trim: true },
    dateOfBirth: Date,
    gender: { type: String, enum: ['male', 'female', 'other'] },
    address: {
      street: String,
      city: String,
      region: String,
      country: { type: String, default: 'Ethiopia' },
    },
    occupation: String,
    emergencyContact: {
      name: String,
      phone: String,
      relationship: String,
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    notes: String,
  },
  { timestamps: true }
);

module.exports = mongoose.model('Customer', customerSchema);
