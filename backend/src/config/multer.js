const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { configure, isConfigured, cloudinary } = require('./cloudinary');

// Configure Cloudinary on startup (if env vars are set)
configure();

// ── Disk storage (local dev fallback) ───────────────────────────────────────
const createDiskStorage = (folder) =>
  multer.diskStorage({
    destination: (req, file, cb) => {
      const dir = path.join(process.env.UPLOAD_PATH || './uploads', folder);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (req, file, cb) => {
      const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      cb(null, `${unique}${path.extname(file.originalname)}`);
    },
  });

/**
 * Returns a URL-safe relative path for locally stored files.
 * e.g.  /uploads/vehicles/1234567890.jpg
 */
const getRelativePath = (file) => {
  if (file.path && file.path.startsWith('http')) return file.path; // already a URL (Cloudinary)
  const normalised = (file.path || '').replace(/\\/g, '/');
  const idx = normalised.indexOf('/uploads/');
  if (idx !== -1) return normalised.substring(idx);
  return `/uploads/${file.filename}`;
};

// ── Cloudinary storage ───────────────────────────────────────────────────────
let CloudinaryStorage;
try {
  CloudinaryStorage = require('multer-storage-cloudinary').CloudinaryStorage;
} catch (e) {
  CloudinaryStorage = null;
}

const createCloudinaryStorage = (folder) => {
  if (!CloudinaryStorage || !isConfigured()) return null;
  return new CloudinaryStorage({
    cloudinary,
    params: {
      folder: `smartcar-insure/${folder}`,
      allowed_formats: ['jpg', 'jpeg', 'png', 'gif'],
      transformation: [{ width: 1200, crop: 'limit', quality: 'auto' }],
    },
  });
};

// ── Build a multer instance for a given folder ───────────────────────────────
const buildUploader = (folder, imageOnly = false) => {
  const cloudStorage = createCloudinaryStorage(folder);
  const storage = cloudStorage || createDiskStorage(folder);

  const fileFilter = (req, file, cb) => {
    const allowed = imageOnly ? /jpeg|jpg|png|gif/ : /jpeg|jpg|png|gif|pdf|doc|docx/;
    const ext = allowed.test(path.extname(file.originalname).toLowerCase());
    const mime = imageOnly
      ? /image\//.test(file.mimetype)
      : (allowed.test(file.mimetype) || /application\//.test(file.mimetype));
    if (ext || mime) return cb(null, true);
    cb(new Error(imageOnly ? 'Only image files are allowed' : 'Only images and documents are allowed'));
  };

  return multer({
    storage,
    limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10485760 },
    fileFilter,
  });
};

// ── Exported uploaders ───────────────────────────────────────────────────────
exports.uploadVehiclePhotos = buildUploader('vehicles', true);
exports.uploadClaimDocs = buildUploader('claims', false);
exports.uploadAssessmentPhotos = buildUploader('assessments', true);

/**
 * Extract the final storable URL/path from a multer file object.
 * - Cloudinary: file.path is already the full HTTPS URL
 * - Disk: convert absolute path to /uploads/... relative URL
 */
exports.getRelativePath = getRelativePath;
