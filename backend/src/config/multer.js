const multer = require('multer');
const path = require('path');
const fs = require('fs');

const createStorage = (folder) =>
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
 * Returns the URL-safe relative path for a stored file.
 * e.g. "/uploads/vehicles/1234567890.jpg"
 * This is what gets saved to MongoDB and served by express.static.
 */
const getRelativePath = (file) => {
  // Normalise to forward slashes and find /uploads/
  const normalised = file.path.replace(/\\/g, '/');
  const idx = normalised.indexOf('/uploads/');
  if (idx !== -1) return normalised.substring(idx);
  // Fallback: build from destination + filename
  return `/uploads/${file.filename}`;
};

const fileFilter = (req, file, cb) => {
  const allowed = /jpeg|jpg|png|gif|pdf|doc|docx/;
  const ext = allowed.test(path.extname(file.originalname).toLowerCase());
  const mime = allowed.test(file.mimetype);
  if (ext && mime) return cb(null, true);
  cb(new Error('Only images and documents are allowed'));
};

const imageFilter = (req, file, cb) => {
  const allowed = /jpeg|jpg|png|gif/;
  const ext = allowed.test(path.extname(file.originalname).toLowerCase());
  if (ext) return cb(null, true);
  cb(new Error('Only image files are allowed'));
};

exports.uploadClaimDocs = multer({
  storage: createStorage('claims'),
  limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10485760 },
  fileFilter,
});

exports.uploadVehiclePhotos = multer({
  storage: createStorage('vehicles'),
  limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10485760 },
  fileFilter: imageFilter,
});

exports.uploadAssessmentPhotos = multer({
  storage: createStorage('assessments'),
  limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10485760 },
  fileFilter: imageFilter,
});

exports.getRelativePath = getRelativePath;
