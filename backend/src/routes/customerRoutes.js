const express = require('express');
const { getCustomers, getCustomer, updateMyProfile, getCustomerHistory } = require('../controllers/customerController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(protect);

router.get('/', authorize('admin', 'manager', 'agent', 'underwriter', 'claims_officer'), getCustomers);
router.put('/me', authorize('customer'), updateMyProfile);
router.get('/me/history', authorize('customer'), getCustomerHistory);
router.get('/:id', authorize('admin', 'manager', 'agent', 'underwriter', 'claims_officer', 'customer'), getCustomer);
router.get('/:id/history', authorize('admin', 'manager', 'agent', 'underwriter'), getCustomerHistory);

module.exports = router;
