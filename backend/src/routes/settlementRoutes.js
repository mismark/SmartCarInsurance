const express = require('express');
const { processSettlement, getSettlements, getSettlement } = require('../controllers/settlementController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(protect);

router.post('/', authorize('finance_officer', 'admin'), processSettlement);
router.get('/', authorize('finance_officer', 'admin', 'manager', 'customer'), getSettlements);
router.get('/:id', authorize('finance_officer', 'admin', 'manager', 'customer'), getSettlement);

module.exports = router;
