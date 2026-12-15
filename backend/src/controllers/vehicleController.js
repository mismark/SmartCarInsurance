const Vehicle = require('../models/Vehicle');
const AuditLog = require('../models/AuditLog');
const { getRelativePath } = require('../config/multer');
const { success, error } = require('../utils/apiResponse');

// @desc    Register vehicle
// @route   POST /api/vehicles
// @access  Customer, Agent
const registerVehicle = async (req, res, next) => {
  try {
    const {
      registrationNumber, manufacturer, model, year, vehicleType,
      engineNumber, chassisNumber, color, fuelType, seatingCapacity, estimatedValue,
      ownerId,
    } = req.body;

    if (await Vehicle.findOne({ registrationNumber: registrationNumber.toUpperCase() })) {
      return error(res, 'Vehicle with this registration number already exists', 400);
    }

    const owner = ownerId || req.user._id;
    // Save URL-safe relative paths so they're directly usable in <img src="...">
    const photos = req.files ? req.files.map(f => getRelativePath(f)) : [];

    const vehicle = await Vehicle.create({
      owner,
      registrationNumber,
      manufacturer,
      model,
      year,
      vehicleType,
      engineNumber,
      chassisNumber,
      color,
      fuelType,
      seatingCapacity,
      estimatedValue,
      photos,
      registeredBy: req.user._id,
    });

    await AuditLog.create({ user: req.user._id, action: 'REGISTER_VEHICLE', resource: 'Vehicle', resourceId: vehicle._id });
    return success(res, vehicle, 'Vehicle registered successfully', 201);
  } catch (err) {
    next(err);
  }
};

// @desc    Get my vehicles
// @route   GET /api/vehicles/my
// @access  Customer
const getMyVehicles = async (req, res, next) => {
  try {
    const vehicles = await Vehicle.find({ owner: req.user._id }).sort({ createdAt: -1 });
    return success(res, vehicles);
  } catch (err) {
    next(err);
  }
};

// @desc    Get all vehicles
// @route   GET /api/vehicles
// @access  Agent, Admin, Underwriter
const getVehicles = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, verificationStatus, search } = req.query;
    const filter = {};
    if (verificationStatus) filter.verificationStatus = verificationStatus;
    if (search) filter.$or = [
      { registrationNumber: new RegExp(search, 'i') },
      { manufacturer: new RegExp(search, 'i') },
      { model: new RegExp(search, 'i') },
    ];

    const total = await Vehicle.countDocuments(filter);
    const vehicles = await Vehicle.find(filter)
      .populate('owner', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    return success(res, { vehicles, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single vehicle
// @route   GET /api/vehicles/:id
// @access  Private
const getVehicle = async (req, res, next) => {
  try {
    const vehicle = await Vehicle.findById(req.params.id).populate('owner', 'firstName lastName email phone');
    if (!vehicle) return error(res, 'Vehicle not found', 404);
    return success(res, vehicle);
  } catch (err) {
    next(err);
  }
};

// @desc    Update vehicle
// @route   PUT /api/vehicles/:id
// @access  Customer (own), Agent, Admin
const updateVehicle = async (req, res, next) => {
  try {
    const vehicle = await Vehicle.findById(req.params.id);
    if (!vehicle) return error(res, 'Vehicle not found', 404);
    if (req.user.role === 'customer' && vehicle.owner.toString() !== req.user._id.toString()) {
      return error(res, 'Not authorized to update this vehicle', 403);
    }
    const { manufacturer, model, year, color, estimatedValue, engineNumber, chassisNumber } = req.body;
    Object.assign(vehicle, { manufacturer, model, year, color, estimatedValue, engineNumber, chassisNumber });
    await vehicle.save();
    return success(res, vehicle, 'Vehicle updated');
  } catch (err) {
    next(err);
  }
};

// @desc    Verify vehicle
// @route   PUT /api/vehicles/:id/verify
// @access  Agent, Underwriter, Admin
const verifyVehicle = async (req, res, next) => {
  try {
    const { status, notes } = req.body;
    const vehicle = await Vehicle.findByIdAndUpdate(
      req.params.id,
      { verificationStatus: status, verifiedBy: req.user._id, verifiedAt: new Date(), verificationNotes: notes },
      { new: true }
    );
    if (!vehicle) return error(res, 'Vehicle not found', 404);
    await AuditLog.create({ user: req.user._id, action: 'VERIFY_VEHICLE', resource: 'Vehicle', resourceId: vehicle._id, details: `Status: ${status}` });
    return success(res, vehicle, `Vehicle ${status}`);
  } catch (err) {
    next(err);
  }
};

// @desc    Add photos to an existing vehicle
// @route   PUT /api/vehicles/:id/photos
// @access  Customer (own vehicle), Agent, Admin
const addVehiclePhotos = async (req, res, next) => {
  try {
    const vehicle = await Vehicle.findById(req.params.id);
    if (!vehicle) return error(res, 'Vehicle not found', 404);
    if (req.user.role === 'customer' && vehicle.owner.toString() !== req.user._id.toString()) {
      return error(res, 'Not authorized to update this vehicle', 403);
    }
    if (!req.files || req.files.length === 0) {
      return error(res, 'No photos provided', 400);
    }
    const newPhotos = req.files.map(f => getRelativePath(f));
    vehicle.photos = [...(vehicle.photos || []), ...newPhotos];
    await vehicle.save();
    await AuditLog.create({ user: req.user._id, action: 'ADD_VEHICLE_PHOTOS', resource: 'Vehicle', resourceId: vehicle._id });
    return success(res, vehicle, `${newPhotos.length} photo(s) added`);
  } catch (err) {
    next(err);
  }
};

module.exports = { registerVehicle, getMyVehicles, getVehicles, getVehicle, updateVehicle, verifyVehicle, addVehiclePhotos };
