const express = require('express');
const router = express.Router();
const { getPublicReviews, createReview } = require('../controllers/reviewController');
const { protect, authorize } = require('../middlewares/authMiddleware');

router.get('/', getPublicReviews);
router.post('/', protect, authorize('customer'), createReview);

module.exports = router;