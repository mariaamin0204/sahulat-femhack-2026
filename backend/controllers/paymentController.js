const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const User = require('../models/User');
const Counter = require('../models/Counter');
const { createAndEmitNotification } = require('../utils/notificationHelper');

const generateReceiptNumber = async () => {
  const counter = await Counter.findByIdAndUpdate(
    'receipt_2026',
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return `RCP-2026-${String(counter.seq).padStart(4, '0')}`;
};

// @desc    Pay for a booking from Customer's Sahulat Wallet with strict idempotency
// @route   POST /api/payments/pay
exports.payWithWallet = async (req, res) => {
  try {
    const { bookingId, idempotencyKey } = req.body;

    if (!bookingId || !idempotencyKey) {
      return res.status(400).json({
        message: 'bookingId and idempotencyKey are required',
      });
    }

    // 1. Idempotency check: if same idempotencyKey already succeeded, return exact cached result (no double charge!)
    const existingByKey = await Payment.findOne({ idempotencyKey });
    if (existingByKey) {
      if (existingByKey.customer.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Idempotency key belongs to another user' });
      }
      const user = await User.findById(req.user._id).select('walletBalance');
      return res.json({
        message: 'Payment already processed (idempotent replay)',
        idempotentReplay: true,
        payment: existingByKey,
        walletBalance: user.walletBalance,
      });
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    if (booking.customer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied: you can only pay for your own booking' });
    }

    if (booking.status === 'Cancelled') {
      return res.status(400).json({ message: 'Cannot pay for a cancelled booking' });
    }

    // 2. Check if booking is already paid
    const existingBookingPayment = await Payment.findOne({ booking: booking._id });
    if (booking.paymentStatus === 'paid' || existingBookingPayment) {
      const user = await User.findById(req.user._id).select('walletBalance');
      return res.json({
        message: 'Booking is already paid',
        idempotentReplay: true,
        payment: existingBookingPayment,
        walletBalance: user.walletBalance,
      });
    }

    // 3. Atomic balance deduction so concurrent retries cannot overdraft or double-charge
    const updatedCustomer = await User.findOneAndUpdate(
      { _id: req.user._id, walletBalance: { $gte: booking.amount } },
      { $inc: { walletBalance: -booking.amount } },
      { new: true }
    );

    if (!updatedCustomer) {
      return res.status(400).json({
        message: `Insufficient Sahulat Wallet balance. Required: PKR ${booking.amount}`,
      });
    }

    const receiptNumber = await generateReceiptNumber();

    let payment;
    try {
      payment = await Payment.create({
        booking: booking._id,
        customer: req.user._id,
        provider: booking.provider,
        amount: booking.amount,
        method: 'Sahulat Wallet',
        idempotencyKey,
        receiptNumber,
        status: 'completed',
      });
    } catch (createErr) {
      // Rollback balance if duplicate key race occurred
      await User.findByIdAndUpdate(req.user._id, { $inc: { walletBalance: booking.amount } });
      if (createErr.code === 11000) {
        const existing = await Payment.findOne({
          $or: [{ idempotencyKey }, { booking: booking._id }],
        });
        const freshUser = await User.findById(req.user._id).select('walletBalance');
        return res.json({
          message: 'Duplicate request prevented by idempotency lock',
          idempotentReplay: true,
          payment: existing,
          walletBalance: freshUser.walletBalance,
        });
      }
      throw createErr;
    }

    // Credit provider wallet (simulated marketplace payout)
    await User.findByIdAndUpdate(booking.provider, { $inc: { walletBalance: booking.amount } });

    booking.paymentStatus = 'paid';
    await booking.save();

    const io = req.app.get('io');
    await createAndEmitNotification(io, {
      recipient: booking.provider,
      title: `Payment Received: ${booking.trackingNumber}`,
      message: `PKR ${booking.amount} has been paid via Sahulat Wallet for ${booking.serviceTitle}.`,
      type: 'payment',
      relatedBooking: booking._id,
      trackingNumber: booking.trackingNumber,
    });

    if (io) {
      io.to(`user:${booking.customer.toString()}`).emit('booking:paid', {
        bookingId: booking._id,
        payment,
      });
      io.to(`user:${booking.provider.toString()}`).emit('booking:paid', {
        bookingId: booking._id,
        payment,
      });
    }

    res.status(201).json({
      message: 'Payment successful via Sahulat Wallet',
      idempotentReplay: false,
      payment,
      walletBalance: updatedCustomer.walletBalance,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get payment receipt for a booking
// @route   GET /api/payments/receipt/:bookingId
exports.getReceipt = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.bookingId)
      .populate('customer', 'name email phone area')
      .populate('provider', 'name email phone area')
      .populate('providerProfile', 'category area hourlyRate status');

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    const isCustomer = booking.customer._id.toString() === req.user._id.toString();
    const isProvider = booking.provider._id.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isCustomer && !isProvider && !isAdmin) {
      return res.status(403).json({ message: 'Access denied to this receipt' });
    }

    const payment = await Payment.findOne({ booking: booking._id });
    if (!payment) {
      return res.status(404).json({ message: 'No payment receipt found for this booking yet' });
    }

    res.json({ booking, payment });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};