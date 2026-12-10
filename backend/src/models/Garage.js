const mongoose = require('mongoose');

const garageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    address: { type: String, required: true },
    city: String,
    phone: String,
    email: String,
    contactPerson: String,
    isAuthorized: { type: Boolean, default: true },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    specializations: [String],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Garage', garageSchema);
