const Customer = require('../models/Customer');
const User = require('../models/User');
const Vehicle = require('../models/Vehicle');
const Policy = require('../models/Policy');
const { success, error } = require('../utils/apiResponse');

// @desc    Get all customers
// @route   GET /api/customers
// @access  Agent, Underwriter, Admin, Manager
const getCustomers = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search } = req.query;
    let userFilter = { role: 'customer' };
    if (search) userFilter.$or = [
      { firstName: new RegExp(search, 'i') },
      { lastName: new RegExp(search, 'i') },
      { email: new RegExp(search, 'i') },
    ];

    const userIds = (await User.find(userFilter).select('_id')).map(u => u._id);
    const filter = { user: { $in: userIds } };

    const total = await Customer.countDocuments(filter);
    const customers = await Customer.find(filter)
      .populate('user', '-password')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    return success(res, { customers, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    next(err);
  }
};

// @desc    Get customer profile (own or by id)
// @route   GET /api/customers/:id
// @access  Private
const getCustomer = async (req, res, next) => {
  try {
    const id = req.params.id === 'me' ? undefined : req.params.id;
    const filter = id ? { _id: id } : { user: req.user._id };
    const customer = await Customer.findOne(filter).populate('user', '-password');
    if (!customer) return error(res, 'Customer profile not found', 404);
    return success(res, customer);
  } catch (err) {
    next(err);
  }
};

// @desc    Update customer profile
// @route   PUT /api/customers/me
// @access  Customer
const updateMyProfile = async (req, res, next) => {
  try {
    const { nationalId, dateOfBirth, gender, address, occupation, emergencyContact } = req.body;
    const customer = await Customer.findOneAndUpdate(
      { user: req.user._id },
      { nationalId, dateOfBirth, gender, address, occupation, emergencyContact },
      { new: true, upsert: true, runValidators: true }
    ).populate('user', '-password');
    return success(res, customer, 'Profile updated');
  } catch (err) {
    next(err);
  }
};

// @desc    Get customer insurance history
// @route   GET /api/customers/:id/history
// @access  Private
const getCustomerHistory = async (req, res, next) => {
  try {
    const userId = req.params.id === 'me' ? req.user._id : req.params.id;
    const vehicles = await Vehicle.find({ owner: userId });
    const policies = await Policy.find({ customer: userId })
      .populate('vehicle', 'registrationNumber manufacturer model')
      .populate('product', 'name type')
      .sort({ createdAt: -1 });
    return success(res, { vehicles, policies });
  } catch (err) {
    next(err);
  }
};

module.exports = { getCustomers, getCustomer, updateMyProfile, getCustomerHistory };
