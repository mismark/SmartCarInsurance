const Settlement = require('../models/Settlement');
const Claim = require('../models/Claim');
const ClaimDecision = require('../models/ClaimDecision');
const Garage = require('../models/Garage');
const sendNotification = require('../utils/sendNotification');
const AuditLog = require('../models/AuditLog');
const { success, error } = require('../utils/apiResponse');

// @desc    Process settlement
// @route   POST /api/settlements
// @access  Finance Officer
const processSettlement = async (req, res, next) => {
  try {
    const { claimId, paymentMethod, recipientType, notes, garageId } = req.body;

    const claim = await Claim.findById(claimId).populate('customer', 'email firstName');
    if (!claim) return error(res, 'Claim not found', 404);
    if (claim.status !== 'approved') return error(res, 'Claim must be approved before settlement', 400);

    // Get latest approved decision for amounts
    const decision = await ClaimDecision.findOne({ claim: claim._id, decision: 'approved' }).sort({ createdAt: -1 });
    if (!decision) return error(res, 'No approved decision found for this claim', 404);

    // FR-080: enforce per-officer financial delegation limit
    const officer = await (require('../models/User')).findById(req.user._id).select('approvalLimit firstName lastName');
    if (officer.approvalLimit > 0 && decision.approvedAmount > officer.approvalLimit) {
      return error(res, `Settlement amount (ETB ${decision.approvedAmount.toLocaleString()}) exceeds your authorization limit of ETB ${officer.approvalLimit.toLocaleString()}. This settlement requires a manager or higher authority.`, 403);
    }

    const existing = await Settlement.findOne({ claim: claim._id, status: 'processed' });
    if (existing) return error(res, 'Settlement already processed for this claim', 400);

    // FR-083: payment to eligible customers or authorized repair garages
    let garage = null;
    if (recipientType === 'garage') {
      garage = await Garage.findById(garageId);
      if (!garage || !garage.isAuthorized) {
        return error(res, 'A valid, authorized garage must be selected for garage payments', 400);
      }
    }

    const settlement = await Settlement.create({
      claim: claim._id,
      decision: decision._id,
      approvedAmount: decision.approvedAmount,
      deductibleAmount: decision.deductibleApplied || 0,
      finalPaymentAmount: decision.approvedAmount,
      paymentMethod,
      recipientType: recipientType || 'customer',
      recipient: recipientType === 'garage' ? undefined : claim.customer._id,
      recipientGarage: recipientType === 'garage' ? garage._id : undefined,
      processedBy: req.user._id,
      status: 'processed',
      notes,
    });

    claim.status = 'settled';
    claim.statusHistory.push({ status: 'settled', changedBy: req.user._id, note: `Settlement processed: ${settlement.transactionReference}` });
    await claim.save();

    await sendNotification({
      userId: claim.customer._id,
      title: 'Claim Settlement Processed',
      message: `Your claim ${claim.claimNumber} has been settled. Amount: ${settlement.finalPaymentAmount} ETB. Reference: ${settlement.transactionReference}`,
      type: 'settlement_processed',
      relatedResource: 'Settlement',
      relatedResourceId: settlement._id,
      emailData: { email: claim.customer.email },
    });

    await AuditLog.create({ user: req.user._id, action: 'PROCESS_SETTLEMENT', resource: 'Settlement', resourceId: settlement._id, details: `Amount: ${settlement.finalPaymentAmount} ETB` });
    return success(res, settlement, 'Settlement processed successfully', 201);
  } catch (err) {
    next(err);
  }
};

// @desc    Get settlements
// @route   GET /api/settlements
// @access  Finance Officer, Admin, Manager
const getSettlements = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status) filter.status = status;
    // Customers only see their own settlements
    if (req.user.role === 'customer') filter.recipient = req.user._id;

    const total = await Settlement.countDocuments(filter);
    const settlements = await Settlement.find(filter)
      .populate('claim', 'claimNumber')
      .populate('recipient', 'firstName lastName email')
      .populate('recipientGarage', 'name city')
      .populate('processedBy', 'firstName lastName')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    return success(res, { settlements, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single settlement
// @route   GET /api/settlements/:id
// @access  Private
const getSettlement = async (req, res, next) => {
  try {
    const settlement = await Settlement.findById(req.params.id)
      .populate('claim')
      .populate('recipient', 'firstName lastName email')
      .populate('processedBy', 'firstName lastName');
    if (!settlement) return error(res, 'Settlement not found', 404);
    return success(res, settlement);
  } catch (err) {
    next(err);
  }
};

module.exports = { processSettlement, getSettlements, getSettlement };
