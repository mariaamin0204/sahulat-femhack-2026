const express = require('express');
const router = express.Router();
const {
  getAnalytics,
  updateSupportStatus,
  createSupportRequest,
} = require('../controllers/adminController');
const { protect, authorize } = require('../middlewares/authMiddleware');

router.get('/analytics', protect, authorize('admin'), getAnalytics);
router.patch('/support/:id', protect, authorize('admin'), updateSupportStatus);
router.post('/support', protect, authorize('customer'), createSupportRequest);

module.exports = router;