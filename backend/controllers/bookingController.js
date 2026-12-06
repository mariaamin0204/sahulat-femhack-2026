const Booking = require('../models/Booking');
const Counter = require('../models/Counter');
const ProviderProfile = require('../models/ProviderProfile');
const Service = require('../models/Service');
const { createAndEmitNotification } = require('../utils/notificationHelper');

const ALLOWED_TRANSITIONS = {
  Requested: ['Accepted', 'Cancelled'],
  Accepted: ['On the way', 'Cancelled'],
  'On the way': ['In Progress', 'Cancelled'],
  'In Progress': ['Completed'],
  Completed: [],
  Cancelled: [],
};

const getNextTrackingNumber = async () => {
  const counter = await Counter.findByIdAndUpdate(
    'booking_2026',
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  const padded = String(counter.seq).padStart(4, '0');
  return `SH-2026-${padded}`;
};

// @desc    Customer creates a new booking
// @route   POST /api/bookings
exports.createBooking = async (req, res) => {
  try {
    const {
      providerProfileId,
      serviceId,
      serviceTitle,
      scheduledDate,
      scheduledSlot,
      address,
      area,
      notes,
    } = req.body;

    if (!providerProfileId || !scheduledDate || !scheduledSlot || !address) {
      return res.status(400).json({
        message: 'Provider, scheduled date, time slot, and service address are required',
      });
    }

    const providerProfile = await ProviderProfile.findById(providerProfileId).populate('user', 'name');
    if (!providerProfile) {
      return res.status(404).json({ message: 'Selected provider not found' });
    }
    if (providerProfile.status !== 'verified') {
      return res.status(400).json({ message: 'Cannot book an unverified provider' });
    }

    // Slot conflict prevention
    const conflict = await Booking.findOne({
      provider: providerProfile.user._id,
      scheduledDate,
      scheduledSlot,
      status: { $in: ['Requested', 'Accepted', 'On the way', 'In Progress'] },
    });
    if (conflict) {
      return res.status(409).json({
        message: `Time slot ${scheduledSlot} on ${scheduledDate} is already booked for this provider`,
      });
    }

    let resolvedTitle = serviceTitle || `${providerProfile.category} Visit`;
    let resolvedAmount = providerProfile.hourlyRate;
    let resolvedCategory = providerProfile.category;
    let resolvedServiceId = null;

    if (serviceId) {
      const svc = await Service.findById(serviceId);
      if (svc) {
        resolvedTitle = svc.title;
        resolvedAmount = svc.basePrice || providerProfile.hourlyRate;
        resolvedCategory = svc.category;
        resolvedServiceId = svc._id;
      }
    }

    const trackingNumber = await getNextTrackingNumber();

    const booking = await Booking.create({
      trackingNumber,
      customer: req.user._id,
      provider: providerProfile.user._id,
      providerProfile: providerProfile._id,
      service: resolvedServiceId,
      serviceTitle: resolvedTitle,
      category: resolvedCategory,
      area: area || providerProfile.area,
      address: address.trim(),
      scheduledDate,
      scheduledSlot,
      notes: notes || '',
      amount: resolvedAmount,
      status: 'Requested',
      statusHistory: [
        {
          status: 'Requested',
          updatedBy: req.user._id,
          updatedByName: req.user.name,
          role: 'customer',
          note: 'Booking created by customer',
          timestamp: new Date(),
        },
      ],
    });

    const populatedBooking = await Booking.findById(booking._id)
      .populate('customer', 'name email phone area')
      .populate('provider', 'name email phone area')
      .populate('providerProfile', 'category area hourlyRate status averageRating');

    const io = req.app.get('io');
    await createAndEmitNotification(io, {
      recipient: providerProfile.user._id,
      title: `New Job Alert: ${trackingNumber}`,
      message: `${req.user.name} requested ${resolvedTitle} for ${scheduledDate} (${scheduledSlot}).`,
      type: 'booking_new',
      relatedBooking: booking._id,
      trackingNumber,
    });

    if (io) {
      io.to(`user:${providerProfile.user._id.toString()}`).emit('booking:created', {
        booking: populatedBooking,
      });
    }

    res.status(201).json({ booking: populatedBooking });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get bookings for logged-in customer or provider (or admin)
// @route   GET /api/bookings
exports.getMyBookings = async (req, res) => {
  try {
    let filter = {};
    if (req.user.role === 'customer') {
      filter.customer = req.user._id;
    } else if (req.user.role === 'provider') {
      filter.provider = req.user._id;
    }

    const bookings = await Booking.find(filter)
      .populate('customer', 'name email phone area')
      .populate('provider', 'name email phone area')
      .populate('providerProfile', 'category area hourlyRate status averageRating')
      .sort({ createdAt: -1 });

    res.json({ bookings });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get single booking by ID (owner customer, assigned provider, or admin only)
// @route   GET /api/bookings/:id
exports.getBookingById = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('customer', 'name email phone area')
      .populate('provider', 'name email phone area')
      .populate('providerProfile', 'category area hourlyRate status averageRating');

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    const isCustomerOwner = booking.customer._id.toString() === req.user._id.toString();
    const isProviderOwner = booking.provider._id.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isCustomerOwner && !isProviderOwner && !isAdmin) {
      return res.status(403).json({ message: 'Access denied: you do not own this booking' });
    }

    res.json({ booking });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update booking status with RBAC, ownership, transition validation, and immutable append-only history
// @route   PATCH /api/bookings/:id/status
exports.updateBookingStatus = async (req, res) => {
  try {
    const { status, note } = req.body;
    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    const isCustomerOwner = booking.customer.toString() === req.user._id.toString();
    const isProviderOwner = booking.provider.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isCustomerOwner && !isProviderOwner && !isAdmin) {
      return res.status(403).json({ message: 'Access denied: not authorized for this booking' });
    }

    // Role-specific action validation
    if (req.user.role === 'customer') {
      if (status !== 'Cancelled' || !['Requested', 'Accepted'].includes(booking.status)) {
        return res.status(403).json({
          message: 'Customers can only cancel bookings while Requested or Accepted',
        });
      }
    } else if (req.user.role === 'provider') {
      if (!isProviderOwner) {
        return res.status(403).json({ message: 'Access denied: booking belongs to another provider' });
      }
      const allowedForProvider = ['Accepted', 'On the way', 'In Progress', 'Completed', 'Cancelled'];
      if (!allowedForProvider.includes(status)) {
        return res.status(400).json({ message: 'Invalid status for provider' });
      }
    }

    // State machine transition check
    const validNext = ALLOWED_TRANSITIONS[booking.status] || [];
    if (!validNext.includes(status)) {
      return res.status(400).json({
        message: `Invalid status transition from '${booking.status}' to '${status}'`,
      });
    }

    const historyEntry = {
      status,
      updatedBy: req.user._id,
      updatedByName: req.user.name,
      role: req.user.role,
      note: note || `Status updated to ${status}`,
      timestamp: new Date(),
    };

    const updatedBooking = await Booking.findByIdAndUpdate(
      booking._id,
      {
        $set: { status },
        $push: { statusHistory: historyEntry },
      },
      { new: true, runValidators: true }
    )
      .populate('customer', 'name email phone area')
      .populate('provider', 'name email phone area')
      .populate('providerProfile', 'category area hourlyRate status averageRating');

    const io = req.app.get('io');

    // Notify counterpart
    const recipientId =
      req.user._id.toString() === booking.customer.toString()
        ? booking.provider
        : booking.customer;

    await createAndEmitNotification(io, {
      recipient: recipientId,
      title: `Booking ${booking.trackingNumber}: ${status}`,
      message: `${req.user.name} updated your booking (${booking.serviceTitle}) to "${status}".`,
      type: 'booking_status',
      relatedBooking: booking._id,
      trackingNumber: booking.trackingNumber,
    });

    if (io) {
      io.to(`user:${booking.customer.toString()}`).emit('booking:statusUpdated', {
        booking: updatedBooking,
      });
      io.to(`user:${booking.provider.toString()}`).emit('booking:statusUpdated', {
        booking: updatedBooking,
      });
    }

    res.json({ booking: updatedBooking });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Public tracking endpoint with limited non-sensitive info (Stretch goal)
// @route   GET /api/bookings/public/track/:trackingNumber
exports.publicTrackBooking = async (req, res) => {
  try {
    const booking = await Booking.findOne({
      trackingNumber: req.params.trackingNumber.toUpperCase(),
    }).select('trackingNumber serviceTitle category area scheduledDate scheduledSlot status paymentStatus statusHistory createdAt');

    if (!booking) {
      return res.status(404).json({ message: 'Tracking number not found' });
    }

    const safeHistory = booking.statusHistory.map((h) => ({
      status: h.status,
      role: h.role,
      timestamp: h.timestamp,
    }));

    res.json({
      tracking: {
        trackingNumber: booking.trackingNumber,
        serviceTitle: booking.serviceTitle,
        category: booking.category,
        area: booking.area,
        scheduledDate: booking.scheduledDate,
        scheduledSlot: booking.scheduledSlot,
        status: booking.status,
        paymentStatus: booking.paymentStatus,
        statusHistory: safeHistory,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};