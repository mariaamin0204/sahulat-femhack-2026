
const mongoose = require('mongoose');

const BOOKING_STATUSES = [
  'Requested',
  'Accepted',
  'On the way',
  'In Progress',
  'Completed',
  'Cancelled',
];

const statusHistoryEntrySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      required: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    updatedByName: {
      type: String,
      default: '',
    },
    role: {
      type: String,
      enum: ['customer', 'provider', 'admin', 'system'],
      required: true,
    },
    note: {
      type: String,
      default: '',
    },
    timestamp: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    trackingNumber: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    provider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    providerProfile: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProviderProfile',
      required: true,
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      default: null,
    },
    serviceTitle: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      required: true,
    },
    area: {
      type: String,
      required: true,
    },
    address: {
      type: String,
      required: true,
    },
    scheduledDate: {
      type: String,
      required: true,
    },
    scheduledSlot: {
      type: String,
      required: true,
    },
    notes: {
      type: String,
      default: '',
    },
    amount: {
      type: Number,
      required: true,
      min: 100,
    },
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      default: 'Requested',
    },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'paid'],
      default: 'unpaid',
    },
    isReviewed: {
      type: Boolean,
      default: false,
    },
    statusHistory: {
      type: [statusHistoryEntrySchema],
      default: [],
    },
    externalId: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

// Protect statusHistory against replacement or removal on updates
bookingSchema.pre('findOneAndUpdate', function (next) {
  const update = this.getUpdate() || {};
  if (
    (update.$set && update.$set.statusHistory !== undefined) ||
    update.$unset?.statusHistory !== undefined ||
    update.$pull?.statusHistory !== undefined ||
    update.statusHistory !== undefined
  ) {
    return next(new Error('Immutable field violation: statusHistory is append-only and cannot be edited or deleted'));
  }
  next();
});

bookingSchema.statics.BOOKING_STATUSES = BOOKING_STATUSES;

module.exports = mongoose.model('Booking', bookingSchema);
