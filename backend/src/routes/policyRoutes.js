const express = require('express');
const { getPolicies, getPolicy, cancelPolicy, renewPolicy, getPolicyClaims, getPolicyDocument, suspendPolicy } = require('../controllers/policyController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(protect);

router.get('/', getPolicies);
router.get('/:id', getPolicy);
router.get('/:id/document', getPolicyDocument);
router.put('/:id/cancel', authorize('admin', 'underwriter'), cancelPolicy);
router.put('/:id/suspend', authorize('admin', 'underwriter'), suspendPolicy);
router.post('/:id/renew', authorize('customer', 'agent', 'admin', 'underwriter'), renewPolicy);
router.get('/:id/claims', getPolicyClaims);

module.exports = router;
