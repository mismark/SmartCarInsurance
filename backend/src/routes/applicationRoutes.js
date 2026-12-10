const express = require('express');
const { submitApplication, getApplications, getApplication, reviewApplication } = require('../controllers/applicationController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(protect);

router.post('/', authorize('customer', 'agent'), submitApplication);
router.get('/', getApplications);
router.get('/:id', getApplication);
router.put('/:id/review', authorize('underwriter', 'admin'), reviewApplication);

module.exports = router;
