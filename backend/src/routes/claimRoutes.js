const express = require('express');
const { submitClaim, getClaims, getClaim, uploadDocuments, requestAdditionalInfo, assignClaim } = require('../controllers/claimController');
const { appealClaim } = require('../controllers/decisionController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { uploadClaimDocs } = require('../config/multer');

const router = express.Router();
router.use(protect);

router.post('/', authorize('customer'), uploadClaimDocs.array('documents', 10), submitClaim);
router.get('/', getClaims);
router.get('/:id', getClaim);
router.post('/:id/documents', authorize('customer'), uploadClaimDocs.array('documents', 10), uploadDocuments);
router.post('/:id/appeal', authorize('customer'), appealClaim);
router.put('/:id/request-info', authorize('claims_officer', 'admin'), requestAdditionalInfo);
router.put('/:id/assign', authorize('admin', 'manager'), assignClaim);

module.exports = router;
