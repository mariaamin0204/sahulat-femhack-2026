const express = require('express');
const router = express.Router();
const {
  getVerifiedProviders,
  getMyProviderProfile,
  applyOrUpdateProvider,
  updateAvailability,
  getOccupiedSlots,
  verifyProvider,
} = require('../controllers/providerController');
const { protect, authorize } = require('../middlewares/authMiddleware');
const { upload } = require('../middlewares/uploadMiddleware');

router.get('/', getVerifiedProviders);
router.get('/me', protect, authorize('provider'), getMyProviderProfile);
router.post('/apply', protect, authorize('provider'), upload.single('document'), applyOrUpdateProvider);
router.patch('/availability', protect, authorize('provider'), updateAvailability);
router.get('/:providerUserId/occupied-slots', getOccupiedSlots);
router.patch('/:profileId/verify', protect, authorize('admin'), verifyProvider);

module.exports = router;