
const mongoose = require('mongoose');

const availabilitySlotSchema = new mongoose.Schema(
  {
    day: {
      type: String,
      enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      required: true,
    },
    slots: {
      type: [String],
      default: ['09:00 AM', '11:00 AM', '02:00 PM', '04:00 PM'],
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
  },
  { _id: false }
);

const providerProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    category: {
      type: String,
      required: [true, 'Service category is required'],
      trim: true,
    },
    area: {
      type: String,
      required: [true, 'Service area is required'],
      trim: true,
    },
    hourlyRate: {
      type: Number,
      required: [true, 'Hourly rate in PKR is required'],
      min: 200,
      default: 1200,
    },
    bio: {
      type: String,
      default: '',
      maxlength: 1000,
    },
    experienceYears: {
      type: Number,
      default: 2,
      min: 0,
    },
    cnicNumber: {
      type: String,
      default: '',
      trim: true,
    },
    documentUrl: {
      type: String,
      default: '',
    },
    documentPublicId: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending',
    },
    rejectionReason: {
      type: String,
      default: '',
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    availability: {
      type: [availabilitySlotSchema],
      default: [
        { day: 'Monday', slots: ['09:00 AM', '11:00 AM', '02:00 PM', '04:00 PM'], isAvailable: true },
        { day: 'Tuesday', slots: ['09:00 AM', '11:00 AM', '02:00 PM', '04:00 PM'], isAvailable: true },
        { day: 'Wednesday', slots: ['09:00 AM', '11:00 AM', '02:00 PM', '04:00 PM'], isAvailable: true },
        { day: 'Thursday', slots: ['09:00 AM', '11:00 AM', '02:00 PM', '04:00 PM'], isAvailable: true },
        { day: 'Friday', slots: ['09:00 AM', '11:00 AM', '03:00 PM', '05:00 PM'], isAvailable: true },
        { day: 'Saturday', slots: ['10:00 AM', '01:00 PM', '04:00 PM'], isAvailable: true },
      ],
    },
    averageRating: {
      type: Number,
      default: 0,
    },
    reviewCount: {
      type: Number,
      default: 0,
    },
    externalId: {
      type: String,
      default: null,
      index: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ProviderProfile', providerProfileSchema);
