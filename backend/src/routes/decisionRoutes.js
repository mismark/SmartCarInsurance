const express = require('express');
const { recordDecision, getClaimDecisions } = require('../controllers/decisionController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(protect);

router.post('/', authorize('claims_officer', 'admin'), recordDecision);
router.get('/claim/:claimId', authorize('claims_officer', 'admin', 'manager', 'customer'), getClaimDecisions);

module.exports = router;
