const express = require('express');
const { getDashboardStats, getClaimsReport, getPaymentsReport, getSettlementsReport, getPoliciesReport, exportClaimsReport, exportPaymentsReport, exportSettlementsReport, exportPoliciesReport } = require('../controllers/reportController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(protect, authorize('admin', 'manager', 'finance_officer', 'claims_officer', 'underwriter'));

router.get('/dashboard', getDashboardStats);
router.get('/claims', getClaimsReport);
router.get('/claims/export', exportClaimsReport);
router.get('/payments', getPaymentsReport);
router.get('/payments/export', exportPaymentsReport);
router.get('/settlements', getSettlementsReport);
router.get('/settlements/export', exportSettlementsReport);
router.get('/policies', getPoliciesReport);
router.get('/policies/export', exportPoliciesReport);

module.exports = router;
