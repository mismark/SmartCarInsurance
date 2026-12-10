const User = require('../models/User');
const Customer = require('../models/Customer');
const generateToken = require('../utils/generateToken');
const AuditLog = require('../models/AuditLog');
const { success, error } = require('../utils/apiResponse');

// @desc    Register customer
// @route   POST /api/auth/register
// @access  Public
const register = async (req, res, next) => {
  try {
    const { firstName, lastName, email, password, phone } = req.body;

    if (await User.findOne({ email })) {
      return error(res, 'Email already registered', 400);
    }

    const user = await User.create({ firstName, lastName, email, password, phone, role: 'customer' });

    // Auto-create customer profile
    await Customer.create({ user: user._id });

    await AuditLog.create({ user: user._id, action: 'REGISTER', resource: 'User', details: 'Self-registration' });

    return success(res, { token: generateToken(user._id), user: sanitize(user) }, 'Registration successful', 201);
  } catch (err) {
    next(err);
  }
};

// @desc    Login
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });

    if (!user || !(await user.matchPassword(password))) {
      return error(res, 'Invalid email or password', 401);
    }
    if (!user.isActive) return error(res, 'Account is deactivated. Contact support.', 401);

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    await AuditLog.create({ user: user._id, action: 'LOGIN', resource: 'User', details: 'User login', ipAddress: req.ip });

    return success(res, { token: generateToken(user._id), user: sanitize(user) }, 'Login successful');
  } catch (err) {
    next(err);
  }
};

// @desc    Get current user
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    return success(res, user);
  } catch (err) {
    next(err);
  }
};

// @desc    Update profile
// @route   PUT /api/auth/profile
// @access  Private
const updateProfile = async (req, res, next) => {
  try {
    const { firstName, lastName, phone } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { firstName, lastName, phone },
      { new: true, runValidators: true }
    ).select('-password');
    return success(res, user, 'Profile updated');
  } catch (err) {
    next(err);
  }
};

// @desc    Change password
// @route   PUT /api/auth/change-password
// @access  Private
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id);
    if (!(await user.matchPassword(currentPassword))) {
      return error(res, 'Current password is incorrect', 400);
    }
    user.password = newPassword;
    await user.save();
    await AuditLog.create({ user: user._id, action: 'CHANGE_PASSWORD', resource: 'User', ipAddress: req.ip });
    return success(res, null, 'Password changed successfully');
  } catch (err) {
    next(err);
  }
};

const sanitize = (user) => ({
  _id: user._id,
  firstName: user.firstName,
  lastName: user.lastName,
  email: user.email,
  phone: user.phone,
  role: user.role,
  isActive: user.isActive,
  createdAt: user.createdAt,
});

module.exports = { register, login, getMe, updateProfile, changePassword };
