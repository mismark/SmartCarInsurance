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

connectDB();

const app = express();

// Security & middleware
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: process.env.FRONTEND_URL || '*', credentials: true }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiting
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 300 });
app.use('/api', limiter);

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

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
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
