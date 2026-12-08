const mongoose = require('mongoose');
const { ALLOWED_SLOTS } = require('./Appointment');

const WORKING_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const doctorSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    name: {
      type: String,
      required: [true, 'Doctor name is required'],
      trim: true,
    },
    specialization: {
      type: String,
      required: [true, 'Specialization is required'],
      trim: true,
    },
    consultationFee: {
      type: Number,
      required: [true, 'Consultation fee is required'],
      min: [100, 'Consultation fee must be at least 100'],
      max: [5000, 'Consultation fee cannot exceed 5000'],
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
      default: '',
    },
    avatar: {
      type: String,
      trim: true,
      default: '',
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    workingDays: {
      type: [String],
      enum: WORKING_DAYS,
      default: () => [...WORKING_DAYS],
    },
    availableSlots: {
      type: [String],
      enum: ALLOWED_SLOTS,
      default: () => [...ALLOWED_SLOTS],
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Doctor', doctorSchema);
module.exports.WORKING_DAYS = WORKING_DAYS;
