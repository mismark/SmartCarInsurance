require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const rateLimit = require('express-rate-limit');

const connectDB = require('./config/db');
const Policy = require('./models/Policy');
const Notification = require('./models/Notification');
const { errorHandler, notFound } = require('./middleware/errorMiddleware');

// Route imports
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const customerRoutes = require('./routes/customerRoutes');
const vehicleRoutes = require('./routes/vehicleRoutes');
const productRoutes = require('./routes/productRoutes');
const applicationRoutes = require('./routes/applicationRoutes');
const policyRoutes = require('./routes/policyRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const claimRoutes = require('./routes/claimRoutes');
const assessmentRoutes = require('./routes/assessmentRoutes');
const aiRoutes = require('./routes/aiRoutes');
const decisionRoutes = require('./routes/decisionRoutes');
const settlementRoutes = require('./routes/settlementRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const reportRoutes = require('./routes/reportRoutes');
const auditRoutes = require('./routes/auditRoutes');
const garageRoutes = require('./routes/garageRoutes');
const identityRoutes = require('./routes/identityRoutes');

connectDB();

const app = express();

// Trust Render/Vercel reverse proxy so req.ip and rate-limiting work correctly
app.set('trust proxy', 1);

// CORS — allow the configured frontend URL(s), or * in development
const allowedOrigins = process.env.FRONTEND_URL
  ? process.env.FRONTEND_URL.split(',').map((u) => u.trim())
  : ['http://localhost:5173'];

app.use(
  cors({
    origin: (origin, cb) => {
      // Allow requests with no origin (mobile apps, curl, Postman)
      if (!origin) return cb(null, true);
      if (allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return cb(null, true);
      }
      cb(new Error(`CORS: origin ${origin} not allowed`));
    },
    credentials: true,
  })
);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    // Render serves over HTTPS; enforce HSTS in production
    hsts: process.env.NODE_ENV === 'production'
      ? { maxAge: 31536000, includeSubDomains: true }
      : false,
  })
);

app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Tighter rate limit in production
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 150 : 500,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', limiter);

// Auth routes get a stricter limiter (brute-force protection)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { success: false, message: 'Too many login attempts. Try again in 15 minutes.' },
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

// Static files for uploads
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/products', productRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/policies', policyRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/claims', claimRoutes);
app.use('/api/assessments', assessmentRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/decisions', decisionRoutes);
app.use('/api/settlements', settlementRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/garages', garageRoutes);
app.use('/api/identity', identityRoutes);

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    env: process.env.NODE_ENV,
    timestamp: new Date().toISOString(),
  });
});

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`SmartCar Insure API running on port ${PORT} [${process.env.NODE_ENV}]`);
  startExpiryNotifications();
});

/**
 * FR-030: Notify customers about upcoming policy expiration.
 * Runs every 24 hours; notifies for policies expiring within 30 days.
 */
function startExpiryNotifications() {
  const run = async () => {
    try {
      const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      const expiring = await Policy.find({
        status: 'active',
        expiryNotificationSent: { $ne: true },
        endDate: { $gte: new Date(), $lte: in30Days },
      }).limit(50);

      for (const policy of expiring) {
        await Notification.create({
          recipient: policy.customer,
          title: 'Policy Expiring Soon',
          message: `Your insurance policy ${policy.policyNumber} expires on ${policy.endDate.toISOString().split('T')[0]}. Renew to keep your coverage active.`,
          type: 'policy_expiring',
          relatedResource: 'Policy',
          relatedResourceId: policy._id,
        });
        policy.expiryNotificationSent = true;
        await policy.save();
      }
      if (expiring.length > 0) {
        console.log(`[ExpiryNotifier] Sent ${expiring.length} expiration notification(s)`);
      }
    } catch (err) {
      console.error('[ExpiryNotifier] Failed:', err.message);
    }
  };

  run(); // Run once at startup
  setInterval(run, 24 * 60 * 60 * 1000); // Then every 24 hours
}

module.exports = app;
