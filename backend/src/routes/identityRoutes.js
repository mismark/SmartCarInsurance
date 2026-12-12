const express = require('express');
const multer  = require('multer');
const path    = require('path');
const fs      = require('fs');
const { getRelativePath } = require('../config/multer');
const {
  getMyVerification,
  submitIdentity,
  sendOTPHandler,
  verifyOTPHandler,
  listVerifications,
  reviewVerification,
} = require('../controllers/identityController');
const { protect, authorize } = require('../middleware/authMiddleware');

// ── Multer setup for ID document images ──────────────────────────────────────
// Try Cloudinary first; fall back to disk storage
let storage;
try {
  const { CloudinaryStorage } = require('multer-storage-cloudinary');
  const { cloudinary, isConfigured } = require('../config/cloudinary');
  if (isConfigured()) {
    storage = new CloudinaryStorage({
      cloudinary,
      params: {
        folder: 'smartcar-insure/identity',
        allowed_formats: ['jpg', 'jpeg', 'png'],
        transformation: [{ width: 1600, crop: 'limit', quality: 'auto' }],
      },
    });
  }
} catch (_) {}

if (!storage) {
  storage = multer.diskStorage({
    destination: (req, file, cb) => {
      const dir = path.join(process.env.UPLOAD_PATH || './uploads', 'identity');
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (req, file, cb) => {
      cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`);
    },
  });
}

const idImageUpload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/jpeg|jpg|png/.test(path.extname(file.originalname).toLowerCase())) cb(null, true);
    else cb(new Error('Only JPG/PNG images are allowed for identity documents'));
  },
}).fields([
  { name: 'frontImage', maxCount: 1 },
  { name: 'backImage',  maxCount: 1 },
]);

const router = express.Router();
router.use(protect);

// Customer routes
router.get('/me',          authorize('customer'), getMyVerification);
router.post('/',           authorize('customer'), idImageUpload, submitIdentity);
router.post('/send-otp',   authorize('customer'), sendOTPHandler);
router.post('/verify-otp', authorize('customer'), verifyOTPHandler);

// Admin routes
router.get('/',            authorize('admin', 'manager'), listVerifications);
router.put('/:id/review',  authorize('admin'), reviewVerification);

module.exports = router;
