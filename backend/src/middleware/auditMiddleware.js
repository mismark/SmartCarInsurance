const AuditLog = require('../models/AuditLog');

const audit = (action, resource) => async (req, res, next) => {
  const originalJson = res.json.bind(res);
  res.json = async (data) => {
    if (res.statusCode < 400 && req.user) {
      try {
        await AuditLog.create({
          user: req.user._id,
          action,
          resource,
          resourceId: req.params.id || (data && data.data && data.data._id) || null,
          details: `${req.method} ${req.originalUrl}`,
          ipAddress: req.ip,
        });
      } catch (e) {
        // Audit failure should not break the response
      }
    }
    return originalJson(data);
  };
  next();
};

module.exports = { audit };
