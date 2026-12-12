const IdentityVerification = require('../models/IdentityVerification');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { generateOTP, verifyOTP, sendOTP } = require('../utils/otpUtils');
const { getRelativePath } = require('../config/multer');
const { success, error } = require('../utils/apiResponse');

// @desc    Get my identity verification status
// @route   GET /api/identity/me
// @access  Customer
const getMyVerification = async (req, res, next) => {
  try {
    const record = await IdentityVerification.findOne({ user: req.user._id });
    return success(res, record || null);
  } catch (err) { next(err); }
};

// @desc    Submit identity details + upload front/back images
// @route   POST /api/identity
// @access  Customer
const submitIdentity = async (req, res, next) => {
  try {
    const { documentType, documentNumber, issuedBy, issueDate, expiryDate, phone } = req.body;

    if (!documentType || !documentNumber || !phone) {
      return error(res, 'Document type, document number and phone number are required', 400);
    }

    // Extract uploaded file paths
    const files = req.files || {};
    const frontImage = files.frontImage?.[0] ? getRelativePath(files.frontImage[0]) : null;
    const backImage  = files.backImage?.[0]  ? getRelativePath(files.backImage[0])  : null;

    if (!frontImage) return error(res, 'Front image of the document is required', 400);

    // Upsert — allow re-submission if previously rejected
    const existing = await IdentityVerification.findOne({ user: req.user._id });
    if (existing && ['otp_verified', 'approved'].includes(existing.status)) {
      return error(res, 'Your identity is already verified', 400);
    }

    const payload = {
      user: req.user._id,
      documentType,
      documentNumber: documentNumber.trim().toUpperCase(),
      issuedBy,
      issueDate: issueDate || undefined,
      expiryDate: expiryDate || undefined,
      frontImage,
      backImage,
      phone,
      status: 'pending',
      otpVerified: false,
      otpAttempts: 0,
    };

    let record;
    if (existing) {
      Object.assign(existing, payload);
      record = await existing.save();
    } else {
      record = await IdentityVerification.create(payload);
    }

    await AuditLog.create({ user: req.user._id, action: 'SUBMIT_IDENTITY', resource: 'IdentityVerification', resourceId: record._id });
    return success(res, record, 'Identity details submitted. Send OTP to verify your phone number.', 201);
  } catch (err) { next(err); }
};

// @desc    Send OTP to phone number
// @route   POST /api/identity/send-otp
// @access  Customer
const sendOTPHandler = async (req, res, next) => {
  try {
    const record = await IdentityVerification.findOne({ user: req.user._id });
    if (!record) return error(res, 'Please submit your identity details first', 400);
    if (['otp_verified', 'approved'].includes(record.status)) {
      return error(res, 'Phone already verified', 400);
    }

    // Rate-limit: max 5 OTP sends per record lifetime
    if (record.otpAttempts >= 5) {
      return error(res, 'Too many OTP requests. Please contact support.', 429);
    }

    // Don't allow resend within 60 seconds
    if (record.otpExpire && record.otpExpire > new Date(Date.now() - 60_000)) {
      const secondsLeft = Math.ceil((record.otpExpire.getTime() - Date.now() + 10 * 60 * 1000 - 9 * 60 * 1000) / 1000);
      if (secondsLeft > 0) {
        return error(res, `Please wait ${secondsLeft} seconds before requesting a new code.`, 429);
      }
    }

    const { otp, hash, expire } = generateOTP();
    record.otpHash    = hash;
    record.otpExpire  = expire;
    record.otpAttempts += 1;
    record.status     = 'otp_pending';
    await record.save();

    await sendOTP(record.phone, otp);

    return success(res, { phone: record.phone }, `Verification code sent to ${record.phone}`);
  } catch (err) { next(err); }
};

// @desc    Verify OTP code
// @route   POST /api/identity/verify-otp
// @access  Customer
const verifyOTPHandler = async (req, res, next) => {
  try {
    const { otp } = req.body;
    if (!otp || otp.length !== 6) return error(res, 'Please enter the 6-digit code', 400);

    const record = await IdentityVerification.findOne({ user: req.user._id });
    if (!record) return error(res, 'No identity submission found', 404);
    if (record.status === 'otp_verified' || record.status === 'approved') {
      return error(res, 'Phone number already verified', 400);
    }
    if (!record.otpHash || !record.otpExpire) {
      return error(res, 'No OTP found — please request a new code first', 400);
    }
    if (new Date() > record.otpExpire) {
      return error(res, 'Verification code has expired. Please request a new one.', 400);
    }

    if (!verifyOTP(otp, record.otpHash)) {
      return error(res, 'Invalid verification code', 400);
    }

    record.otpVerified = true;
    record.otpHash     = undefined; // clear the hash
    record.otpExpire   = undefined;
    record.status      = 'otp_verified'; // awaiting staff approval
    await record.save();

    // Update the user's phone number if not already set
    await User.findByIdAndUpdate(req.user._id, { phone: record.phone });

    await AuditLog.create({ user: req.user._id, action: 'VERIFY_IDENTITY_OTP', resource: 'IdentityVerification', resourceId: record._id });
    return success(res, record, 'Phone verified successfully! Your identity is now under review.');
  } catch (err) { next(err); }
};

// @desc    Admin: list all verifications
// @route   GET /api/identity
// @access  Admin
const listVerifications = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status) filter.status = status;

    const total = await IdentityVerification.countDocuments(filter);
    const records = await IdentityVerification.find(filter)
      .populate('user', 'firstName lastName email phone')
      .populate('reviewedBy', 'firstName lastName')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    return success(res, { records, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) { next(err); }
};

// @desc    Admin: approve or reject verification
// @route   PUT /api/identity/:id/review
// @access  Admin
const reviewVerification = async (req, res, next) => {
  try {
    const { decision, rejectionReason } = req.body;
    if (!['approved', 'rejected'].includes(decision)) {
      return error(res, 'Decision must be approved or rejected', 400);
    }
    if (decision === 'rejected' && !rejectionReason) {
      return error(res, 'A rejection reason is required', 400);
    }

    const record = await IdentityVerification.findById(req.params.id);
    if (!record) return error(res, 'Verification not found', 404);
    if (record.status !== 'otp_verified') {
      return error(res, 'Only OTP-verified submissions can be reviewed', 400);
    }

    record.status         = decision;
    record.reviewedBy     = req.user._id;
    record.reviewedAt     = new Date();
    record.rejectionReason = decision === 'rejected' ? rejectionReason : undefined;
    await record.save();

    await AuditLog.create({ user: req.user._id, action: `IDENTITY_${decision.toUpperCase()}`, resource: 'IdentityVerification', resourceId: record._id });
    return success(res, record, `Identity verification ${decision}`);
  } catch (err) { next(err); }
};

module.exports = { getMyVerification, submitIdentity, sendOTPHandler, verifyOTPHandler, listVerifications, reviewVerification };
