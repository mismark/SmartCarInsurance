const Garage = require('../models/Garage');
const { success, error } = require('../utils/apiResponse');

// @desc    List garages
// @route   GET /api/garages
// @access  Staff
const getGarages = async (req, res, next) => {
  try {
    const garages = await Garage.find().sort({ name: 1 });
    return success(res, garages);
  } catch (err) {
    next(err);
  }
};

// @desc    Create garage
// @route   POST /api/garages
// @access  Admin
const createGarage = async (req, res, next) => {
  try {
    const garage = await Garage.create(req.body);
    return success(res, garage, 'Garage created', 201);
  } catch (err) {
    next(err);
  }
};

// @desc    Update garage
// @route   PUT /api/garages/:id
// @access  Admin
const updateGarage = async (req, res, next) => {
  try {
    const garage = await Garage.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!garage) return error(res, 'Garage not found', 404);
    return success(res, garage, 'Garage updated');
  } catch (err) {
    next(err);
  }
};

// @desc    Delete garage
// @route   DELETE /api/garages/:id
// @access  Admin
const deleteGarage = async (req, res, next) => {
  try {
    const garage = await Garage.findByIdAndDelete(req.params.id);
    if (!garage) return error(res, 'Garage not found', 404);
    return success(res, null, 'Garage deleted');
  } catch (err) {
    next(err);
  }
};

module.exports = { getGarages, createGarage, updateGarage, deleteGarage };
