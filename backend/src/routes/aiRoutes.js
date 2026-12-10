const express = require('express');
const { analyzeClaim, getClaimAnalyses, getAnalysis, getModelPerformance, detectDamage } = require('../controllers/aiController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(protect);

router.post('/analyze/:claimId', authorize('claims_officer', 'admin', 'manager'), analyzeClaim);
router.post('/detect-damage/:claimId', authorize('assessor', 'claims_officer', 'admin'), detectDamage);
router.get('/model/performance', authorize('admin', 'manager', 'assessor', 'claims_officer'), getModelPerformance);
router.get('/claim/:claimId', authorize('claims_officer', 'admin', 'manager'), getClaimAnalyses);
router.get('/:id', authorize('claims_officer', 'admin', 'manager'), getAnalysis);

module.exports = router;
