const express = require('express');
const { getProducts, getProduct, createProduct, updateProduct, toggleProduct, requestQuote, getMyQuotes } = require('../controllers/productController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', getProducts);
router.get('/quotes/my', protect, authorize('customer', 'agent'), getMyQuotes);
router.get('/:id', getProduct);
router.post('/', protect, authorize('admin'), createProduct);
router.put('/:id', protect, authorize('admin'), updateProduct);
router.put('/:id/toggle', protect, authorize('admin'), toggleProduct);
router.post('/:id/quote', protect, authorize('customer', 'agent'), requestQuote);

module.exports = router;
