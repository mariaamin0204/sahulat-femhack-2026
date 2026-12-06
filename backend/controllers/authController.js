// @desc    Get current logged in user profile & wallet balance
// @route   GET /api/auth/me
exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (!user) {
      return res.status(401).json({ message: 'User session no longer exists' });
    }
    let providerProfile = null;
    if (user.role === 'provider') {
      providerProfile = await ProviderProfile.findOne({ user: user._id });
    }
    res.json({ user, providerProfile });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};