const express = require('express');
const { registerVehicle, getMyVehicles, getVehicles, getVehicle, updateVehicle, verifyVehicle, addVehiclePhotos } = require('../controllers/vehicleController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { uploadVehiclePhotos } = require('../config/multer');

const router = express.Router();
router.use(protect);

router.get('/my', authorize('customer'), getMyVehicles);
router.post('/', authorize('customer', 'agent', 'admin'), uploadVehiclePhotos.array('photos', 5), registerVehicle);
router.get('/', authorize('admin', 'manager', 'agent', 'underwriter', 'claims_officer', 'assessor'), getVehicles);
router.get('/:id', getVehicle);
router.put('/:id', authorize('customer', 'agent', 'admin'), updateVehicle);
router.put('/:id/photos', authorize('customer', 'agent', 'admin'), uploadVehiclePhotos.array('photos', 5), addVehiclePhotos);
router.put('/:id/verify', authorize('agent', 'underwriter', 'admin'), verifyVehicle);

module.exports = router;
