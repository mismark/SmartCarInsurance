const crypto = require('crypto');

/**
 * Generates a secure password reset token.
 * Returns { token (plain, sent to user), hash (stored in DB) }
 */
const generateResetToken = () => {
  const token = crypto.randomBytes(32).toString('hex');
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  return { token, hash };
};

module.exports = generateResetToken;
