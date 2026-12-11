const User = require('../models/User');
const Customer = require('../models/Customer');
const crypto = require('crypto');
const generateToken = require('../utils/generateToken');
const generateResetToken = require('../utils/generateResetToken');
const sendEmail = require('../utils/sendEmail');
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

// @desc    Forgot password — send reset email (FR-004)
// @route   POST /api/auth/forgot-password
// @access  Public
const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) return error(res, 'Please provide your email address', 400);

    const user = await User.findOne({ email: email.toLowerCase() });

    // Always return success to prevent email enumeration
    if (!user) {
      return success(res, null, 'If that email is registered you will receive a reset link shortly');
    }

    const { token, hash } = generateResetToken();
    user.resetPasswordToken = hash;
    user.resetPasswordExpire = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await user.save({ validateBeforeSave: false });

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const resetUrl = `${frontendUrl}/reset-password?token=${token}&email=${encodeURIComponent(email)}`;

    const html = `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;">
        <h2 style="color:#1e3a8a;">SmartCar Insure — Password Reset</h2>
        <p>Hello ${user.firstName},</p>
        <p>You requested a password reset. Click the button below to set a new password.
           This link expires in <strong>1 hour</strong>.</p>
        <a href="${resetUrl}"
           style="display:inline-block;margin:16px 0;padding:12px 24px;
                  background:#2563eb;color:#fff;border-radius:8px;text-decoration:none;font-weight:600;">
          Reset Password
        </a>
        <p style="color:#666;font-size:13px;">If you did not request this, ignore this email — your password remains unchanged.</p>
        <p style="color:#999;font-size:12px;">Link: ${resetUrl}</p>
      </div>`;

    try {
      await sendEmail({ to: email, subject: 'SmartCar Insure — Password Reset Request', html });
    } catch (emailErr) {
      // Roll back the token if email fails so the user can try again
      user.resetPasswordToken = undefined;
      user.resetPasswordExpire = undefined;
      await user.save({ validateBeforeSave: false });
      return error(res, 'Email could not be sent. Please try again later.', 500);
    }

    await AuditLog.create({ user: user._id, action: 'FORGOT_PASSWORD', resource: 'User', ipAddress: req.ip });
    return success(res, null, 'Password reset link sent to your email');
  } catch (err) {
    next(err);
  }
};

// @desc    Reset password using token (FR-004)
// @route   PUT /api/auth/reset-password
// @access  Public
const resetPassword = async (req, res, next) => {
  try {
    const { token, email, newPassword } = req.body;
    if (!token || !email || !newPassword) {
      return error(res, 'Token, email and new password are required', 400);
    }
    if (newPassword.length < 6) {
      return error(res, 'Password must be at least 6 characters', 400);
    }

    const hash = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      email: email.toLowerCase(),
      resetPasswordToken: hash,
      resetPasswordExpire: { $gt: Date.now() },
    });

    if (!user) return error(res, 'Invalid or expired reset link', 400);

    user.password = newPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    await AuditLog.create({ user: user._id, action: 'RESET_PASSWORD', resource: 'User', ipAddress: req.ip });
    return success(res, { token: generateToken(user._id), user: sanitize(user) }, 'Password reset successfully');
  } catch (err) {
    next(err);
  }
};

module.exports = { register, login, getMe, updateProfile, changePassword, forgotPassword, resetPassword };
