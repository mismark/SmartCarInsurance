const express = require('express');
const { getGarages, createGarage, updateGarage, deleteGarage } = require('../controllers/garageController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(protect);

router.get('/', authorize('admin', 'manager', 'finance_officer', 'claims_officer', 'assessor'), getGarages);
router.post('/', authorize('admin'), createGarage);
router.put('/:id', authorize('admin'), updateGarage);
router.delete('/:id', authorize('admin'), deleteGarage);

module.exports = router;
