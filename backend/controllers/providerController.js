const ProviderProfile = require('../models/ProviderProfile');
const Booking = require('../models/Booking');
const { uploadBufferToCloudinary } = require('../middlewares/uploadMiddleware');
const { createAndEmitNotification } = require('../utils/notificationHelper');

// @desc    Public list of verified providers (with optional filters)
// @route   GET /api/providers
exports.getVerifiedProviders = async (req, res) => {
  try {
    const { category, area, search } = req.query;
    const query = { status: 'verified' };

    if (category && category !== 'all') {
      query.category = { $regex: category, $options: 'i' };
    }
    if (area && area !== 'all') {
      query.area = { $regex: area, $options: 'i' };
    }

    let providers = await ProviderProfile.find(query)
      .populate('user', 'name email phone area')
      .sort({ averageRating: -1, createdAt: -1 });

    if (search) {
      const s = search.toLowerCase();
      providers = providers.filter(
        (p) =>
          p.user?.name?.toLowerCase().includes(s) ||
          p.category?.toLowerCase().includes(s) ||
          p.area?.toLowerCase().includes(s)
      );
    }

    res.json({ providers });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get current provider's own profile
// @route   GET /api/providers/me
exports.getMyProviderProfile = async (req, res) => {
  try {
    const profile = await ProviderProfile.findOne({ user: req.user._id }).populate(
      'user',
      'name email phone area'
    );
    res.json({ profile });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Apply or update provider profile with Multer + Cloudinary document upload
// @route   POST /api/providers/apply
exports.applyOrUpdateProvider = async (req, res) => {
  try {
    const { category, area, hourlyRate, bio, experienceYears, cnicNumber, availability } = req.body;

    if (!category || !area || !hourlyRate) {
      return res.status(400).json({ message: 'Category, area, and hourly rate are required' });
    }

    let existingProfile = await ProviderProfile.findOne({ user: req.user._id });
    let documentUrl = existingProfile?.documentUrl || '';
    let documentPublicId = existingProfile?.documentPublicId || '';

    if (req.file) {
      const uploaded = await uploadBufferToCloudinary(req.file.buffer, 'sahulat_provider_docs');
      documentUrl = uploaded.secure_url;
      documentPublicId = uploaded.public_id;
    }

    if (!documentUrl) {
      return res.status(400).json({
        message: 'Verification document (CNIC / Certificate) upload is required',
      });
    }

    let parsedAvailability = existingProfile?.availability;
    if (availability) {
      try {
        parsedAvailability = typeof availability === 'string' ? JSON.parse(availability) : availability;
      } catch {
        // Keep default if invalid JSON passed
      }
    }

    if (existingProfile) {
      existingProfile.category = category;
      existingProfile.area = area;
      existingProfile.hourlyRate = Number(hourlyRate);
      existingProfile.bio = bio || '';
      existingProfile.experienceYears = Number(experienceYears || existingProfile.experienceYears);
      existingProfile.cnicNumber = cnicNumber || existingProfile.cnicNumber;
      existingProfile.documentUrl = documentUrl;
      existingProfile.documentPublicId = documentPublicId;
      if (parsedAvailability) existingProfile.availability = parsedAvailability;
      // Re-submit for review if previously rejected or document changed
      if (existingProfile.status === 'rejected' || req.file) {
        existingProfile.status = 'pending';
        existingProfile.rejectionReason = '';
      }
      await existingProfile.save();
      return res.json({ message: 'Provider profile updated', profile: existingProfile });
    }

    const newProfile = await ProviderProfile.create({
      user: req.user._id,
      category,
      area,
      hourlyRate: Number(hourlyRate),
      bio: bio || '',
      experienceYears: Number(experienceYears || 2),
      cnicNumber: cnicNumber || '',
      documentUrl,
      documentPublicId,
      status: 'pending',
      ...(parsedAvailability ? { availability: parsedAvailability } : {}),
    });

    res.status(201).json({
      message: 'Provider application submitted for admin verification',
      profile: newProfile,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update provider availability calendar
// @route   PATCH /api/providers/availability
exports.updateAvailability = async (req, res) => {
  try {
    const { availability } = req.body;
    const profile = await ProviderProfile.findOne({ user: req.user._id });
    if (!profile) {
      return res.status(404).json({ message: 'Provider profile not found' });
    }

    profile.availability = availability;
    await profile.save();
    res.json({ message: 'Availability updated', profile });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Check occupied slots for a provider on a specific date
// @route   GET /api/providers/:providerUserId/occupied-slots?date=YYYY-MM-DD
exports.getOccupiedSlots = async (req, res) => {
  try {
    const { providerUserId } = req.params;
    const { date } = req.query;

    if (!date) {
      return res.status(400).json({ message: 'Date query parameter is required' });
    }

    const activeBookings = await Booking.find({
      provider: providerUserId,
      scheduledDate: date,
      status: { $in: ['Requested', 'Accepted', 'On the way', 'In Progress'] },
    }).select('scheduledSlot');

    res.json({
      occupiedSlots: activeBookings.map((b) => b.scheduledSlot),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Admin approves or rejects a provider application
// @route   PATCH /api/providers/:profileId/verify
exports.verifyProvider = async (req, res) => {
  try {
    const { status, rejectionReason } = req.body;
    if (!['verified', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status must be verified or rejected' });
    }

    const profile = await ProviderProfile.findById(req.params.profileId).populate('user', 'name email');
    if (!profile) {
      return res.status(404).json({ message: 'Provider application not found' });
    }

    profile.status = status;
    profile.rejectionReason = status === 'rejected' ? rejectionReason || 'Document verification failed' : '';
    profile.verifiedAt = status === 'verified' ? new Date() : null;
    profile.verifiedBy = req.user._id;
    await profile.save();

    const io = req.app.get('io');
    await createAndEmitNotification(io, {
      recipient: profile.user._id,
      title: status === 'verified' ? 'Provider Account Verified' : 'Provider Application Rejected',
      message:
        status === 'verified'
          ? 'Congratulations! Your Sahulat provider profile is now verified and visible to customers.'
          : `Your provider verification was rejected: ${profile.rejectionReason}`,
      type: 'verification',
    });

    res.json({ message: `Provider marked as ${status}`, profile });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};