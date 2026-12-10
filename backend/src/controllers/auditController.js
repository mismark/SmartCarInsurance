const AuditLog = require('../models/AuditLog');
const { success } = require('../utils/apiResponse');

// @desc    Get audit logs
// @route   GET /api/audit
// @access  Admin, Manager
const getAuditLogs = async (req, res, next) => {
  try {
    const { action, resource, userId, from, to, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (action) filter.action = new RegExp(action, 'i');
    if (resource) filter.resource = resource;
    if (userId) filter.user = userId;
    if (from || to) filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(to);

    const total = await AuditLog.countDocuments(filter);
    const logs = await AuditLog.find(filter)
      .populate('user', 'firstName lastName email role')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    return success(res, { logs, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    next(err);
  }
};

module.exports = { getAuditLogs };
