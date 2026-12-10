const express = require('express');
const { getUsers, getUser, createUser, updateUser, toggleUserStatus } = require('../controllers/userController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(protect, authorize('admin'));

router.route('/').get(getUsers).post(createUser);
router.route('/:id').get(getUser).put(updateUser);
router.put('/:id/toggle-status', toggleUserStatus);

module.exports = router;
