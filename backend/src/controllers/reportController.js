const Claim = require('../models/Claim');
const Policy = require('../models/Policy');
const Payment = require('../models/Payment');
const Settlement = require('../models/Settlement');
const User = require('../models/User');
const Vehicle = require('../models/Vehicle');
const ClaimAnalysis = require('../models/ClaimAnalysis');
const { exportToExcel } = require('../utils/excelExport');
const { success } = require('../utils/apiResponse');

// @desc    Admin/Manager dashboard stats
// @route   GET /api/reports/dashboard
// @access  Admin, Manager
const getDashboardStats = async (req, res, next) => {
  try {
    const [totalCustomers, totalVehicles, totalPolicies, activePolicies, totalClaims, pendingClaims, approvedClaims, rejectedClaims, settledClaims, totalPayments] = await Promise.all([
      User.countDocuments({ role: 'customer' }),
      Vehicle.countDocuments(),
      Policy.countDocuments(),
      Policy.countDocuments({ status: 'active' }),
      Claim.countDocuments(),
      Claim.countDocuments({ status: { $in: ['submitted', 'under_review', 'info_requested', 'ai_analyzed', 'assessment_pending', 'assessment_done'] } }),
      Claim.countDocuments({ status: 'approved' }),
      Claim.countDocuments({ status: 'rejected' }),
      Claim.countDocuments({ status: 'settled' }),
      Payment.countDocuments({ status: 'verified' }),
    ]);

    const premiumRevenue = await Payment.aggregate([
      { $match: { status: 'verified', paymentType: 'premium' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]);

    const settlementsPaid = await Settlement.aggregate([
      { $match: { status: 'processed' } },
      { $group: { _id: null, total: { $sum: '$finalPaymentAmount' } } },
    ]);

    const claimsByStatus = await Claim.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    const claimsByMonth = await Claim.aggregate([
      { $group: { _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
      { $limit: 12 },
    ]);

    const aiRiskDistribution = await ClaimAnalysis.aggregate([
      { $group: { _id: '$riskCategory', count: { $sum: 1 } } },
    ]);

    return success(res, {
      customers: totalCustomers,
      vehicles: totalVehicles,
      policies: { total: totalPolicies, active: activePolicies },
      claims: { total: totalClaims, pending: pendingClaims, approved: approvedClaims, rejected: rejectedClaims, settled: settledClaims },
      financials: {
        premiumRevenue: premiumRevenue[0]?.total || 0,
        settlementsPaid: settlementsPaid[0]?.total || 0,
        netRevenue: (premiumRevenue[0]?.total || 0) - (settlementsPaid[0]?.total || 0),
      },
      claimsByStatus,
      claimsByMonth,
      aiRiskDistribution,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Claims report
// @route   GET /api/reports/claims
// @access  Manager, Admin, Claims Officer
const getClaimsReport = async (req, res, next) => {
  try {
    const { from, to, status } = req.query;
    const filter = {};
    if (from || to) filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(to);
    if (status) filter.status = status;

    const claims = await Claim.find(filter)
      .populate('customer', 'firstName lastName email')
      .populate('vehicle', 'registrationNumber manufacturer model')
      .populate('policy', 'policyNumber')
      .sort({ createdAt: -1 });

    const summary = {
      total: claims.length,
      byStatus: claims.reduce((acc, c) => { acc[c.status] = (acc[c.status] || 0) + 1; return acc; }, {}),
      totalEstimatedDamage: claims.reduce((s, c) => s + (c.estimatedDamageAmount || 0), 0),
    };

    return success(res, { claims, summary });
  } catch (err) {
    next(err);
  }
};

// @desc    Payments/revenue report
// @route   GET /api/reports/payments
// @access  Finance Officer, Manager, Admin
const getPaymentsReport = async (req, res, next) => {
  try {
    const { from, to } = req.query;
    const filter = { status: 'verified' };
    if (from || to) filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(to);

    const payments = await Payment.find(filter)
      .populate('customer', 'firstName lastName')
      .sort({ createdAt: -1 });

    const totalRevenue = payments.reduce((s, p) => s + p.amount, 0);
    return success(res, { payments, totalRevenue, count: payments.length });
  } catch (err) {
    next(err);
  }
};

// @desc    Settlement report
// @route   GET /api/reports/settlements
// @access  Finance Officer, Manager, Admin
const getSettlementsReport = async (req, res, next) => {
  try {
    const { from, to } = req.query;
    const filter = {};
    if (from || to) filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(to);

    const settlements = await Settlement.find(filter)
      .populate('claim', 'claimNumber')
      .populate('recipient', 'firstName lastName')
      .sort({ createdAt: -1 });

    const total = settlements.reduce((s, st) => s + st.finalPaymentAmount, 0);
    return success(res, { settlements, totalPaid: total, count: settlements.length });
  } catch (err) {
    next(err);
  }
};

// @desc    Policy report
// @route   GET /api/reports/policies
// @access  Manager, Admin, Underwriter
const getPoliciesReport = async (req, res, next) => {
  try {
    const policies = await Policy.find()
      .populate('customer', 'firstName lastName')
      .populate('vehicle', 'registrationNumber')
      .populate('product', 'name type')
      .sort({ createdAt: -1 });

    const summary = {
      total: policies.length,
      byStatus: policies.reduce((acc, p) => { acc[p.status] = (acc[p.status] || 0) + 1; return acc; }, {}),
      totalPremium: policies.reduce((s, p) => s + p.premiumAmount, 0),
    };

    return success(res, { policies, summary });
  } catch (err) {
    next(err);
  }
};

// @desc    Export claims report to Excel (FR-101)
// @route   GET /api/reports/claims/export
// @access  Manager, Admin, Claims Officer
const exportClaimsReport = async (req, res, next) => {
  try {
    const { from, to, status } = req.query;
    const filter = {};
    if (from || to) filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(to);
    if (status) filter.status = status;

    const claims = await Claim.find(filter)
      .populate('customer', 'firstName lastName email')
      .populate('vehicle', 'registrationNumber manufacturer model')
      .populate('policy', 'policyNumber')
      .sort({ createdAt: -1 });

    const rows = claims.map((c) => ({
      claimNumber: c.claimNumber,
      customer: `${c.customer?.firstName || ''} ${c.customer?.lastName || ''}`.trim(),
      email: c.customer?.email || '',
      vehicle: `${c.vehicle?.registrationNumber || ''} ${c.vehicle?.manufacturer || ''} ${c.vehicle?.model || ''}`.trim(),
      policy: c.policy?.policyNumber || '',
      accidentDate: c.accidentDate ? new Date(c.accidentDate).toISOString().split('T')[0] : '',
      location: c.accidentLocation || '',
      estimatedDamage: c.estimatedDamageAmount || 0,
      status: c.status,
      submittedAt: c.createdAt ? new Date(c.createdAt).toISOString().split('T')[0] : '',
    }));

    const summary = [
      { metric: 'Total Claims', value: claims.length },
      { metric: 'Total Estimated Damage (ETB)', value: rows.reduce((s, r) => s + r.estimatedDamage, 0) },
      ...Object.entries(rows.reduce((acc, r) => { acc[r.status] = (acc[r.status] || 0) + 1; return acc; }, {}))
        .map(([s, n]) => ({ metric: `Status: ${s}`, value: n })),
    ];

    await exportToExcel(res, `claims-report-${Date.now()}.xlsx`, [
      {
        name: 'Claims',
        columns: [
          { header: 'Claim #', key: 'claimNumber', width: 18 },
          { header: 'Customer', key: 'customer', width: 22 },
          { header: 'Email', key: 'email', width: 24 },
          { header: 'Vehicle', key: 'vehicle', width: 26 },
          { header: 'Policy', key: 'policy', width: 16 },
          { header: 'Accident Date', key: 'accidentDate', width: 14 },
          { header: 'Location', key: 'location', width: 28 },
          { header: 'Est. Damage (ETB)', key: 'estimatedDamage', width: 16 },
          { header: 'Status', key: 'status', width: 14 },
          { header: 'Submitted', key: 'submittedAt', width: 12 },
        ],
        rows,
      },
      { name: 'Summary', columns: [{ header: 'Metric', key: 'metric', width: 32 }, { header: 'Value', key: 'value', width: 16 }], rows: summary },
    ]);
  } catch (err) {
    next(err);
  }
};

// @desc    Export payments report to Excel (FR-101)
// @route   GET /api/reports/payments/export
// @access  Finance Officer, Manager, Admin
const exportPaymentsReport = async (req, res, next) => {
  try {
    const { from, to } = req.query;
    const filter = { status: 'verified' };
    if (from || to) filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(to);

    const payments = await Payment.find(filter)
      .populate('customer', 'firstName lastName email')
      .populate('policy', 'policyNumber')
      .sort({ createdAt: -1 });

    const rows = payments.map((p) => ({
      reference: p.transactionReference,
      customer: `${p.customer?.firstName || ''} ${p.customer?.lastName || ''}`.trim(),
      email: p.customer?.email || '',
      policy: p.policy?.policyNumber || '',
      amount: p.amount,
      method: p.paymentMethod,
      type: p.paymentType,
      receipt: p.receiptNumber || '',
      verifiedAt: p.verifiedAt ? new Date(p.verifiedAt).toISOString().split('T')[0] : '',
    }));

    await exportToExcel(res, `payments-report-${Date.now()}.xlsx`, [
      {
        name: 'Payments',
        columns: [
          { header: 'Reference', key: 'reference', width: 24 },
          { header: 'Customer', key: 'customer', width: 22 },
          { header: 'Email', key: 'email', width: 24 },
          { header: 'Policy', key: 'policy', width: 16 },
          { header: 'Amount (ETB)', key: 'amount', width: 14 },
          { header: 'Method', key: 'method', width: 14 },
          { header: 'Type', key: 'type', width: 10 },
          { header: 'Receipt', key: 'receipt', width: 20 },
          { header: 'Verified', key: 'verifiedAt', width: 12 },
        ],
        rows,
      },
      { name: 'Summary', columns: [{ header: 'Metric', key: 'metric', width: 32 }, { header: 'Value', key: 'value', width: 16 }], rows: [
        { metric: 'Verified Payments', value: payments.length },
        { metric: 'Total Collected (ETB)', value: payments.reduce((s, p) => s + p.amount, 0) },
      ] },
    ]);
  } catch (err) {
    next(err);
  }
};

// @desc    Export settlements report to Excel (FR-101)
// @route   GET /api/reports/settlements/export
// @access  Finance Officer, Manager, Admin
const exportSettlementsReport = async (req, res, next) => {
  try {
    const { from, to } = req.query;
    const filter = {};
    if (from || to) filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(to);

    const settlements = await Settlement.find(filter)
      .populate('claim', 'claimNumber')
      .populate('recipient', 'firstName lastName email')
      .populate('processedBy', 'firstName lastName')
      .sort({ createdAt: -1 });

    const rows = settlements.map((s) => ({
      reference: s.transactionReference,
      claim: s.claim?.claimNumber || '',
      recipient: `${s.recipient?.firstName || ''} ${s.recipient?.lastName || ''}`.trim(),
      recipientEmail: s.recipient?.email || '',
      approvedAmount: s.approvedAmount,
      deductible: s.deductibleAmount || 0,
      paid: s.finalPaymentAmount,
      method: s.paymentMethod,
      status: s.status,
      settledAt: s.settlementDate ? new Date(s.settlementDate).toISOString().split('T')[0] : '',
      processedBy: `${s.processedBy?.firstName || ''} ${s.processedBy?.lastName || ''}`.trim(),
    }));

    await exportToExcel(res, `settlements-report-${Date.now()}.xlsx`, [
      {
        name: 'Settlements',
        columns: [
          { header: 'Reference', key: 'reference', width: 24 },
          { header: 'Claim #', key: 'claim', width: 18 },
          { header: 'Recipient', key: 'recipient', width: 22 },
          { header: 'Recipient Email', key: 'recipientEmail', width: 24 },
          { header: 'Approved (ETB)', key: 'approvedAmount', width: 14 },
          { header: 'Deductible (ETB)', key: 'deductible', width: 14 },
          { header: 'Paid (ETB)', key: 'paid', width: 14 },
          { header: 'Method', key: 'method', width: 14 },
          { header: 'Status', key: 'status', width: 12 },
          { header: 'Settled', key: 'settledAt', width: 12 },
          { header: 'Processed By', key: 'processedBy', width: 20 },
        ],
        rows,
      },
      { name: 'Summary', columns: [{ header: 'Metric', key: 'metric', width: 32 }, { header: 'Value', key: 'value', width: 16 }], rows: [
        { metric: 'Settlements', value: settlements.length },
        { metric: 'Total Paid (ETB)', value: settlements.reduce((s, x) => s + x.finalPaymentAmount, 0) },
      ] },
    ]);
  } catch (err) {
    next(err);
  }
};

// @desc    Export policies report to Excel (FR-101)
// @route   GET /api/reports/policies/export
// @access  Manager, Admin, Underwriter
const exportPoliciesReport = async (req, res, next) => {
  try {
    const policies = await Policy.find()
      .populate('customer', 'firstName lastName email')
      .populate('vehicle', 'registrationNumber manufacturer model')
      .populate('product', 'name type')
      .sort({ createdAt: -1 });

    const rows = policies.map((p) => ({
      policyNumber: p.policyNumber,
      customer: `${p.customer?.firstName || ''} ${p.customer?.lastName || ''}`.trim(),
      email: p.customer?.email || '',
      vehicle: `${p.vehicle?.registrationNumber || ''} ${p.vehicle?.manufacturer || ''} ${p.vehicle?.model || ''}`.trim(),
      product: p.product?.name || '',
      productType: p.product?.type || '',
      premium: p.premiumAmount,
      deductible: p.deductibleAmount || 0,
      startDate: p.startDate ? new Date(p.startDate).toISOString().split('T')[0] : '',
      endDate: p.endDate ? new Date(p.endDate).toISOString().split('T')[0] : '',
      status: p.status,
    }));

    await exportToExcel(res, `policies-report-${Date.now()}.xlsx`, [
      {
        name: 'Policies',
        columns: [
          { header: 'Policy #', key: 'policyNumber', width: 18 },
          { header: 'Customer', key: 'customer', width: 22 },
          { header: 'Email', key: 'email', width: 24 },
          { header: 'Vehicle', key: 'vehicle', width: 26 },
          { header: 'Product', key: 'product', width: 28 },
          { header: 'Type', key: 'productType', width: 14 },
          { header: 'Premium (ETB)', key: 'premium', width: 14 },
          { header: 'Deductible (ETB)', key: 'deductible', width: 14 },
          { header: 'Start', key: 'startDate', width: 12 },
          { header: 'End', key: 'endDate', width: 12 },
          { header: 'Status', key: 'status', width: 12 },
        ],
        rows,
      },
      { name: 'Summary', columns: [{ header: 'Metric', key: 'metric', width: 32 }, { header: 'Value', key: 'value', width: 16 }], rows: [
        { metric: 'Total Policies', value: policies.length },
        { metric: 'Total Premium (ETB)', value: policies.reduce((s, p) => s + p.premiumAmount, 0) },
      ] },
    ]);
  } catch (err) {
    next(err);
  }
};

module.exports = { getDashboardStats, getClaimsReport, getPaymentsReport, getSettlementsReport, getPoliciesReport, exportClaimsReport, exportPaymentsReport, exportSettlementsReport, exportPoliciesReport };
