const crypto = require('crypto');

/**
 * Generate a 6-digit OTP.
 * Returns { otp (plain, sent to user), hash (stored in DB), expire (Date) }
 */
const generateOTP = () => {
  const otp = String(Math.floor(100000 + Math.random() * 900000));
  const hash = crypto.createHash('sha256').update(otp).digest('hex');
  const expire = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
  return { otp, hash, expire };
};

/**
 * Verify a plain OTP against its stored hash.
 */
const verifyOTP = (plain, hash) => {
  const h = crypto.createHash('sha256').update(plain).digest('hex');
  return h === hash;
};

/**
 * Send an OTP via Twilio SMS, or fall back to console logging in development.
 */
const sendOTP = async (phone, otp) => {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_PHONE_NUMBER;

  const message = `Your SmartCar Insure verification code is: ${otp}. It expires in 10 minutes. Do not share it with anyone.`;

  if (sid && token && from && sid !== 'your_twilio_account_sid') {
    // Twilio SMS
    const twilio = require('twilio')(sid, token);
    await twilio.messages.create({ body: message, from, to: phone });
    console.log(`[OTP] Sent via Twilio to ${phone}`);
  } else {
    // Dev / no-Twilio fallback — log to console
    console.log(`\n${'='.repeat(50)}`);
    console.log(`[OTP FALLBACK] Phone: ${phone}`);
    console.log(`[OTP FALLBACK] Code : ${otp}`);
    console.log(`${'='.repeat(50)}\n`);
  }
};

module.exports = { generateOTP, verifyOTP, sendOTP };
