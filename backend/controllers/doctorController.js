const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const { cache, DOCTORS_CACHE_KEY } = require('../config/cache');
const { parseUtcMidnight } = require('../middleware/validateAppointment');
const resolveDoctorForUser = require('../utils/resolveDoctor');

async function getDoctors(req, res, next) {
  try {
    const cachedDoctors = cache.get(DOCTORS_CACHE_KEY);
    if (cachedDoctors !== undefined) {
      res.set('X-Cache', 'HIT');
      return res.status(200).json({
        success: true,
        doctors: cachedDoctors,
      });
    }

    const doctors = await Doctor.find({ isActive: { $ne: false } })
      .sort({ name: 1 })
      .lean();
    cache.set(DOCTORS_CACHE_KEY, doctors, 60);
    res.set('X-Cache', 'MISS');

    return res.status(200).json({
      success: true,
      doctors,
    });
  } catch (err) {
    return next(err);
  }
}

async function getDoctorBookedSlots(req, res, next) {
  try {
    const { id } = req.params;
    const { date } = req.query;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid doctor ID.',
      });
    }

    const normalizedDate = parseUtcMidnight(date);
    if (!normalizedDate) {
      return res.status(400).json({
        success: false,
        message: 'Valid date query parameter (YYYY-MM-DD) is required.',
      });
    }

    const booked = await Appointment.find({
      doctorId: id,
      date: normalizedDate,
      status: { $ne: 'cancelled' },
    })
      .select('timeSlot')
      .lean();

    return res.status(200).json({
      success: true,
      bookedSlots: booked.map((b) => b.timeSlot),
    });
  } catch (err) {
    return next(err);
  }
}

async function toggleDoctorAvailability(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid doctor ID.',
      });
    }

    const doctor = await Doctor.findById(id);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found.',
      });
    }

    if (req.user.role === 'doctor') {
      const myDoctor = await resolveDoctorForUser(req.user.id);
      if (!myDoctor || String(myDoctor._id) !== String(doctor._id)) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: you can only toggle your own availability.',
        });
      }
    }

    doctor.isAvailable = !doctor.isAvailable;
    await doctor.save();

    cache.del(DOCTORS_CACHE_KEY);

    return res.status(200).json({
      success: true,
      doctor,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getDoctors,
  getDoctorBookedSlots,
  toggleDoctorAvailability,
};
