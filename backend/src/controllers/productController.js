const InsuranceProduct = require('../models/InsuranceProduct');
const Vehicle = require('../models/Vehicle');
const PremiumQuote = require('../models/PremiumQuote');
const Policy = require('../models/Policy');
const { calculatePremium } = require('../utils/premiumCalculator');
const { success, error } = require('../utils/apiResponse');

// @desc    Get all products
// @route   GET /api/products
// @access  Public/Private
const getProducts = async (req, res, next) => {
  try {
    const filter = { isActive: true };
    if (req.user && ['admin', 'manager'].includes(req.user.role)) delete filter.isActive;
    const products = await InsuranceProduct.find(filter).sort({ createdAt: -1 });
    return success(res, products);
  } catch (err) {
    next(err);
  }
};

// @desc    Get single product
// @route   GET /api/products/:id
// @access  Public
const getProduct = async (req, res, next) => {
  try {
    const product = await InsuranceProduct.findById(req.params.id);
    if (!product) return error(res, 'Product not found', 404);
    return success(res, product);
  } catch (err) {
    next(err);
  }
};

// @desc    Create product
// @route   POST /api/products
// @access  Admin
const createProduct = async (req, res, next) => {
  try {
    const product = await InsuranceProduct.create({ ...req.body, createdBy: req.user._id });
    return success(res, product, 'Product created', 201);
  } catch (err) {
    next(err);
  }
};

// @desc    Update product
// @route   PUT /api/products/:id
// @access  Admin
const updateProduct = async (req, res, next) => {
  try {
    const product = await InsuranceProduct.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!product) return error(res, 'Product not found', 404);
    return success(res, product, 'Product updated');
  } catch (err) {
    next(err);
  }
};

// @desc    Toggle product active status
// @route   PUT /api/products/:id/toggle
// @access  Admin
const toggleProduct = async (req, res, next) => {
  try {
    const product = await InsuranceProduct.findById(req.params.id);
    if (!product) return error(res, 'Product not found', 404);
    product.isActive = !product.isActive;
    await product.save();
    return success(res, product, `Product ${product.isActive ? 'activated' : 'deactivated'}`);
  } catch (err) {
    next(err);
  }
};

// @desc    Request quotation
// @route   POST /api/products/:id/quote
// @access  Customer, Agent
const requestQuote = async (req, res, next) => {
  try {
    const { vehicleId, startDate } = req.body;
    const product = await InsuranceProduct.findById(req.params.id);
    if (!product || !product.isActive) return error(res, 'Product not found or inactive', 404);

    const vehicle = await Vehicle.findById(vehicleId);
    if (!vehicle) return error(res, 'Vehicle not found', 404);
    if (req.user.role === 'customer' && vehicle.owner.toString() !== req.user._id.toString()) {
      return error(res, 'Not your vehicle', 403);
    }

    const result = calculatePremium(product, vehicle, req.user);
    const start = new Date(startDate || Date.now());
    const end = new Date(start.getTime() + product.validityPeriod * 24 * 60 * 60 * 1000);

    const quote = await PremiumQuote.create({
      customer: req.user._id,
      vehicle: vehicle._id,
      product: product._id,
      vehicleValue: vehicle.estimatedValue,
      baseRate: product.baseRate,
      vehicleTypeMultiplier: result.vehicleTypeMultiplier,
      ageMultiplier: result.ageMultiplier,
      calculatedPremium: result.calculatedPremium,
      deductibleAmount: result.deductibleAmount,
      coveragePeriodDays: product.validityPeriod,
      startDate: start,
      endDate: end,
      validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      breakdown: result.breakdown,
    });

    return success(res, { quote, product }, 'Quotation generated', 201);
  } catch (err) {
    next(err);
  }
};

// @desc    Get my quotes
// @route   GET /api/products/quotes/my
// @access  Customer
const getMyQuotes = async (req, res, next) => {
  try {
    const quotes = await PremiumQuote.find({ customer: req.user._id })
      .populate('vehicle', 'registrationNumber manufacturer model year vehicleType')
      .populate('product', 'name type')
      .sort({ createdAt: -1 });
    return success(res, quotes);
  } catch (err) {
    next(err);
  }
};

module.exports = { getProducts, getProduct, createProduct, updateProduct, toggleProduct, requestQuote, getMyQuotes };
