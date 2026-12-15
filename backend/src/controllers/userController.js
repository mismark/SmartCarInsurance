const User = require('../models/User');
const Customer = require('../models/Customer');
const AuditLog = require('../models/AuditLog');
const { success, error } = require('../utils/apiResponse');

// @desc    Get all users
// @route   GET /api/users
// @access  Admin
const getUsers = async (req, res, next) => {
  try {
    const { role, isActive, page = 1, limit = 20, search } = req.query;
    const filter = {};
    if (role) filter.role = role;
    if (isActive !== undefined) filter.isActive = isActive === 'true';
    if (search) filter.$or = [
      { firstName: new RegExp(search, 'i') },
      { lastName: new RegExp(search, 'i') },
      { email: new RegExp(search, 'i') },
    ];

    const total = await User.countDocuments(filter);
    const users = await User.find(filter)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    return success(res, { users, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single user
// @route   GET /api/users/:id
// @access  Admin
const getUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) return error(res, 'User not found', 404);
    return success(res, user);
  } catch (err) {
    next(err);
  }
};

// @desc    Create user (by admin)
// @route   POST /api/users
// @access  Admin
const createUser = async (req, res, next) => {
  try {
    const { firstName, lastName, email, password, phone, role, approvalLimit } = req.body;
    if (await User.findOne({ email })) return error(res, 'Email already in use', 400);
    const user = await User.create({ firstName, lastName, email, password, phone, role, approvalLimit: Number(approvalLimit) || 0 });
    if (role === 'customer') await Customer.create({ user: user._id });
    await AuditLog.create({ user: req.user._id, action: 'CREATE_USER', resource: 'User', resourceId: user._id });
    return success(res, { ...user.toObject(), password: undefined }, 'User created', 201);
  } catch (err) {
    next(err);
  }
};

// @desc    Update user
// @route   PUT /api/users/:id
// @access  Admin
const updateUser = async (req, res, next) => {
  try {
    const { firstName, lastName, phone, role, isActive } = req.body;
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { firstName, lastName, phone, role, isActive },
      { new: true, runValidators: true }
    ).select('-password');
    if (!user) return error(res, 'User not found', 404);
    await AuditLog.create({ user: req.user._id, action: 'UPDATE_USER', resource: 'User', resourceId: user._id });
    return success(res, user, 'User updated');
  } catch (err) {
    next(err);
  }
};

// @desc    Toggle user active status
// @route   PUT /api/users/:id/toggle-status
// @access  Admin
const toggleUserStatus = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return error(res, 'User not found', 404);
    user.isActive = !user.isActive;
    await user.save({ validateBeforeSave: false });
    await AuditLog.create({
      user: req.user._id,
      action: user.isActive ? 'ACTIVATE_USER' : 'DEACTIVATE_USER',
      resource: 'User',
      resourceId: user._id,
    });
    return success(res, { isActive: user.isActive }, `User ${user.isActive ? 'activated' : 'deactivated'}`);
  } catch (err) {
    next(err);
  }
};

module.exports = { getUsers, getUser, createUser, updateUser, toggleUserStatus };
