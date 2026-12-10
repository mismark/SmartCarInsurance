const express = require('express');
const { createAssessment, submitAssessment, updateAssessment, getClaimAssessments, getAssessment } = require('../controllers/assessmentController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { uploadAssessmentPhotos } = require('../config/multer');

const router = express.Router();
router.use(protect);

router.post('/', authorize('assessor', 'admin'), uploadAssessmentPhotos.array('photos', 10), createAssessment);
router.get('/claim/:claimId', getClaimAssessments);
router.get('/:id', getAssessment);
router.put('/:id', authorize('assessor', 'admin'), uploadAssessmentPhotos.array('photos', 5), updateAssessment);
router.put('/:id/submit', authorize('assessor', 'admin'), submitAssessment);

module.exports = router;
