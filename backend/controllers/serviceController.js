const Service = require('../models/Service');

// @desc    Get all active services (Public)
// @route   GET /api/services
exports.getServices = async (req, res) => {
  try {
    const { category } = req.query;
    const query = { isActive: true };
    if (category && category !== 'all') {
      query.category = { $regex: category, $options: 'i' };
    }
    const services = await Service.find(query).sort({ category: 1, basePrice: 1 });
    res.json({ services });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};