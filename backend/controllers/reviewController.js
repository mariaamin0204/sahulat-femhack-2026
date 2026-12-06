const Review = require('../models/Review');
const Booking = require('../models/Booking');
const ProviderProfile = require('../models/ProviderProfile');

// @desc    Get public recent reviews
// @route   GET /api/reviews
exports.getPublicReviews = async (req, res) => {
  try {
    const reviews = await Review.find()
      .populate('customer', 'name area')
      .populate('provider', 'name')
      .populate('providerProfile', 'category area')
      .sort({ createdAt: -1 })
      .limit(12);
    res.json({ reviews });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Customer submits a review for a Completed booking
// @route   POST /api/reviews
exports.createReview = async (req, res) => {
  try {
    const { bookingId, rating, comment } = req.body;
    const numRating = Number(rating);

    if (!bookingId || !numRating || numRating < 1 || numRating > 5) {
      return res.status(400).json({ message: 'Valid bookingId and rating (1-5) are required' });
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }
    if (booking.customer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only the booking customer can leave a review' });
    }
    if (booking.status !== 'Completed') {
      return res.status(400).json({ message: 'You can only review a Completed booking' });
    }

    const existing = await Review.findOne({ booking: booking._id });
    if (existing) {
      return res.status(400).json({ message: 'You have already reviewed this booking' });
    }

    const review = await Review.create({
      booking: booking._id,
      customer: req.user._id,
      provider: booking.provider,
      providerProfile: booking.providerProfile,
      rating: numRating,
      comment: comment || '',
    });

    booking.isReviewed = true;
    await booking.save();

    // Aggregate average rating for providerProfile
    const stats = await Review.aggregate([
      { $match: { providerProfile: booking.providerProfile } },
      {
        $group: {
          _id: '$providerProfile',
          avgRating: { $avg: '$rating' },
          count: { $sum: 1 },
        },
      },
    ]);

    if (stats.length > 0) {
      await ProviderProfile.findByIdAndUpdate(booking.providerProfile, {
        averageRating: Math.round(stats[0].avgRating * 10) / 10,
        reviewCount: stats[0].count,
      });
    }

    res.status(201).json({ review });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};