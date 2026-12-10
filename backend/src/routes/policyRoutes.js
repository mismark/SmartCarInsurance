const express = require('express');
const { getPolicies, getPolicy, cancelPolicy, renewPolicy, getPolicyClaims, getPolicyDocument } = require('../controllers/policyController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(protect);

router.get('/', getPolicies);
router.get('/:id', getPolicy);
router.get('/:id/document', getPolicyDocument);
router.put('/:id/cancel', authorize('admin', 'underwriter'), cancelPolicy);
router.post('/:id/renew', authorize('customer', 'agent', 'admin'), renewPolicy);
router.get('/:id/claims', getPolicyClaims);

module.exports = router;
