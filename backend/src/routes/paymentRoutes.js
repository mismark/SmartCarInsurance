const express = require('express');
const { recordPayment, verifyPayment, getPayments, getPayment, downloadReceipt } = require('../controllers/paymentController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(protect);

router.get('/', authorize('admin', 'manager', 'finance_officer', 'customer'), getPayments);
router.post('/', authorize('customer', 'finance_officer', 'agent'), recordPayment);
router.get('/:id', getPayment);
router.get('/:id/receipt', downloadReceipt);
router.put('/:id/verify', authorize('finance_officer', 'admin'), verifyPayment);

module.exports = router;
