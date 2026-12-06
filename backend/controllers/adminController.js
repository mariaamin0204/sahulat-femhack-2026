const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const ProviderProfile = require('../models/ProviderProfile');
const SupportRequest = require('../models/SupportRequest');
const User = require('../models/User');
const Service = require('../models/Service');

// @desc    Admin analytics dashboard: full marketplace data, breakdowns, filters
// @route   GET /api/admin/analytics
exports.getAnalytics = async (req, res) => {
  try {
    const { status, category, area, search } = req.query;

    const filter = {};
    if (status && status !== 'all') filter.status = status;
    if (category && category !== 'all') filter.category = { $regex: category, $options: 'i' };
    if (area && area !== 'all') filter.area = { $regex: area, $options: 'i' };

    if (search) {
      filter.$or = [
        { trackingNumber: { $regex: search, $options: 'i' } },
        { serviceTitle: { $regex: search, $options: 'i' } },
        { area: { $regex: search, $options: 'i' } },
      ];
    }

    const [
      bookings,
      byStatus,
      byCategory,
      byArea,
      revenueAgg,
      providers,
      customers,
      payments,
      services,
      supportRequests,
      totalBookingsCount,
    ] = await Promise.all([
      Booking.find(filter)
        .populate('customer', 'name email phone')
        .populate('provider', 'name email phone')
        .sort({ createdAt: -1 }),
      Booking.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Booking.aggregate([
        { $group: { _id: '$category', count: { $sum: 1 }, revenue: { $sum: '$amount' } } },
        { $sort: { count: -1 } },
      ]),
      Booking.aggregate([
        { $group: { _id: '$area', count: { $sum: 1 }, revenue: { $sum: '$amount' } } },
        { $sort: { count: -1 } },
      ]),
      Payment.aggregate([
        { $match: { status: 'completed' } },
        { $group: { _id: null, totalRevenue: { $sum: '$amount' }, totalPayments: { $sum: 1 } } },
      ]),
      ProviderProfile.find()
        .populate('user', 'name email phone area')
        .sort({ status: 1, createdAt: -1 }),
      User.find({ role: 'customer' })
        .select('-password')
        .sort({ createdAt: -1 }),
      Payment.find()
        .populate('customer', 'name email')
        .populate('provider', 'name')
        .populate('booking', 'trackingNumber serviceTitle area')
        .sort({ createdAt: -1 }),
      Service.find().sort({ category: 1, basePrice: 1 }),
      SupportRequest.find().sort({ createdAt: -1 }),
      Booking.countDocuments(),
    ]);

    const totalRevenue = revenueAgg[0]?.totalRevenue || 0;
    const totalPayments = revenueAgg[0]?.totalPayments || 0;

    res.json({
      summary: {
        totalBookings: totalBookingsCount,
        totalRevenue,
        totalPayments,
        totalCustomers: customers.length,
        totalProviders: providers.length,
        totalServices: services.length,
        pendingProviders: providers.filter((p) => p.status === 'pending').length,
        verifiedProviders: providers.filter((p) => p.status === 'verified').length,
        openSupportRequests: supportRequests.filter((r) => r.status !== 'resolved').length,
      },
      breakdowns: {
        byStatus,
        byCategory,
        byArea,
      },
      bookings,
      providers,
      customers,
      payments,
      services,
      supportRequests,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update support request status (Admin)
// @route   PATCH /api/admin/support/:id
exports.updateSupportStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!['open', 'in_review', 'resolved'].includes(status)) {
      return res.status(400).json({ message: 'Invalid support request status' });
    }
    const updated = await SupportRequest.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    if (!updated) {
      return res.status(404).json({ message: 'Support request not found' });
    }
    res.json({ supportRequest: updated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Customer submits a support request
// @route   POST /api/admin/support
exports.createSupportRequest = async (req, res) => {
  try {
    const { category, area, subject, message } = req.body;
    if (!subject || !message) {
      return res.status(400).json({ message: 'Subject and message are required' });
    }

    const request = await SupportRequest.create({
      customerName: req.user.name,
      customerEmail: req.user.email,
      customerUser: req.user._id,
      category: category || 'General Support',
      area: area || req.user.area || 'Karachi',
      subject,
      message,
      status: 'open',
    });

    res.status(201).json({ supportRequest: request });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};