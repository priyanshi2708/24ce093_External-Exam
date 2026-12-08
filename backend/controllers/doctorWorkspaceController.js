const Appointment = require('../models/Appointment');
const User = require('../models/User');
const { ALLOWED_SLOTS } = require('../models/Appointment');
const { WORKING_DAYS } = require('../models/Doctor');
const { cache, DOCTORS_CACHE_KEY } = require('../config/cache');
const { parseUtcMidnight } = require('../middleware/validateAppointment');
const resolveDoctorForUser = require('../utils/resolveDoctor');
const { formatAppointmentResponse } = require('./appointmentController');

const UTC_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getTodayUtcMidnight() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

async function getDoctorDashboard(req, res, next) {
  try {
    const doctor = await resolveDoctorForUser(req.user.id);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor profile not found for this account.',
      });
    }

    const todayUtc = getTodayUtcMidnight();

    const [
      totalAssigned,
      todayCount,
      upcomingCount,
      completedCount,
      cancelledCount,
      nextAppointmentDoc,
      todayScheduleDocs,
    ] = await Promise.all([
      Appointment.countDocuments({ doctorId: doctor._id }),
      Appointment.countDocuments({ doctorId: doctor._id, date: todayUtc }),
      Appointment.countDocuments({
        doctorId: doctor._id,
        date: { $gte: todayUtc },
        status: { $in: ['booked', 'checked-in', 'in-consultation'] },
      }),
      Appointment.countDocuments({ doctorId: doctor._id, status: 'completed' }),
      Appointment.countDocuments({ doctorId: doctor._id, status: 'cancelled' }),
      Appointment.findOne({
        doctorId: doctor._id,
        date: { $gte: todayUtc },
        status: { $in: ['booked', 'checked-in', 'in-consultation'] },
      })
        .sort({ date: 1, timeSlot: 1 })
        .populate('patientId', 'name phone email')
        .populate('doctorId', 'name specialization')
        .lean(),
      Appointment.find({
        doctorId: doctor._id,
        date: todayUtc,
      })
        .sort({ timeSlot: 1 })
        .populate('patientId', 'name phone email')
        .populate('doctorId', 'name specialization')
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      doctor,
      stats: {
        totalAssigned,
        todayCount,
        upcomingCount,
        completedCount,
        cancelledCount,
      },
      nextAppointment: nextAppointmentDoc ? formatAppointmentResponse(nextAppointmentDoc) : null,
      todaySchedule: todayScheduleDocs.map(formatAppointmentResponse),
    });
  } catch (err) {
    return next(err);
  }
}

async function getDoctorAppointments(req, res, next) {
  try {
    const doctor = await resolveDoctorForUser(req.user.id);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor profile not found for this account.',
      });
    }

    const { scope = 'all', date = '', status = 'All', search = '' } = req.query;
    const todayUtc = getTodayUtcMidnight();
    const filter = { doctorId: doctor._id };

    if (scope === 'today') {
      filter.date = todayUtc;
    } else if (scope === 'upcoming') {
      filter.date = { $gte: todayUtc };
      filter.status = { $in: ['booked', 'checked-in', 'in-consultation'] };
    } else if (scope === 'past') {
      filter.date = { $lt: todayUtc };
    }

    if (date) {
      const parsedDate = parseUtcMidnight(date);
      if (!parsedDate) {
        return res.status(400).json({ success: false, message: 'Invalid date filter.' });
      }
      filter.date = parsedDate;
    }

    if (status && status !== 'All') {
      filter.status = status;
    }

    const records = await Appointment.find(filter)
      .sort({ date: 1, timeSlot: 1 })
      .populate('patientId', 'name phone email')
      .populate('doctorId', 'name specialization')
      .lean();

    const term = String(search).trim().toLowerCase();
    const filtered = term
      ? records.filter((item) => {
          const pName = (item.patientId?.name || '').toLowerCase();
          const apptNo = (item.appointmentNo || '').toLowerCase();
          return pName.includes(term) || apptNo.includes(term);
        })
      : records;

    return res.status(200).json({
      success: true,
      appointments: filtered.map(formatAppointmentResponse),
    });
  } catch (err) {
    return next(err);
  }
}

async function getDoctorSchedule(req, res, next) {
  try {
    const doctor = await resolveDoctorForUser(req.user.id);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor profile not found for this account.',
      });
    }

    const baseDate = req.query.date ? parseUtcMidnight(req.query.date) : getTodayUtcMidnight();
    if (!baseDate) {
      return res.status(400).json({ success: false, message: 'Invalid date parameter.' });
    }

    const weekEnd = new Date(baseDate.getTime() + 6 * 86400000);

    const weekAppointments = await Appointment.find({
      doctorId: doctor._id,
      date: { $gte: baseDate, $lte: weekEnd },
      status: { $ne: 'cancelled' },
    })
      .sort({ date: 1, timeSlot: 1 })
      .populate('patientId', 'name phone email')
      .populate('doctorId', 'name specialization')
      .lean();

    const baseIso = baseDate.toISOString().slice(0, 10);
    const formatted = weekAppointments.map(formatAppointmentResponse);
    const dailyAppointments = formatted.filter(
      (a) => new Date(a.date).toISOString().slice(0, 10) === baseIso
    );

    return res.status(200).json({
      success: true,
      doctor,
      selectedDate: baseIso,
      dailyAppointments,
      weeklyAppointments: formatted,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateDoctorAvailability(req, res, next) {
  try {
    const doctor = await resolveDoctorForUser(req.user.id);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor profile not found for this account.',
      });
    }

    const { isAvailable, workingDays, availableSlots } = req.body || {};
    const todayUtc = getTodayUtcMidnight();
    const activeFuture = await Appointment.find({
      doctorId: doctor._id,
      date: { $gte: todayUtc },
      status: { $in: ['booked', 'checked-in', 'in-consultation'] },
    }).lean();

    if (Array.isArray(workingDays)) {
      const validDays = workingDays.filter((d) => WORKING_DAYS.includes(d));
      if (validDays.length === 0) {
        return res.status(400).json({ success: false, message: 'Select at least one working day.' });
      }
      const conflictDay = activeFuture.find(
        (appt) => !validDays.includes(UTC_WEEKDAYS[new Date(appt.date).getUTCDay()])
      );
      if (conflictDay) {
        return res.status(409).json({
          success: false,
          message: `Cannot remove ${UTC_WEEKDAYS[new Date(conflictDay.date).getUTCDay()]} while appointment ${conflictDay.appointmentNo} is active.`,
        });
      }
      doctor.workingDays = validDays;
    }

    if (Array.isArray(availableSlots)) {
      const validSlots = availableSlots.filter((s) => ALLOWED_SLOTS.includes(s));
      if (validSlots.length === 0) {
        return res.status(400).json({ success: false, message: 'Select at least one time slot.' });
      }
      const conflictSlot = activeFuture.find((appt) => !validSlots.includes(appt.timeSlot));
      if (conflictSlot) {
        return res.status(409).json({
          success: false,
          message: `Cannot remove slot ${conflictSlot.timeSlot} while appointment ${conflictSlot.appointmentNo} is active.`,
        });
      }
      doctor.availableSlots = validSlots;
    }

    if (isAvailable !== undefined) {
      doctor.isAvailable = Boolean(isAvailable);
    }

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

async function getDoctorProfile(req, res, next) {
  try {
    const doctor = await resolveDoctorForUser(req.user.id);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor profile not found for this account.',
      });
    }
    const user = await User.findById(req.user.id).select('name email phone role').lean();
    return res.status(200).json({
      success: true,
      doctor,
      user,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateDoctorProfile(req, res, next) {
  try {
    const doctor = await resolveDoctorForUser(req.user.id);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor profile not found for this account.',
      });
    }

    const { name, specialization, phone, email, consultationFee, avatar } = req.body || {};

    if (name !== undefined) {
      if (!String(name).trim()) {
        return res.status(400).json({ success: false, message: 'Name cannot be empty.' });
      }
      doctor.name = String(name).trim();
    }
    if (specialization !== undefined) {
      if (!String(specialization).trim()) {
        return res.status(400).json({ success: false, message: 'Specialization cannot be empty.' });
      }
      doctor.specialization = String(specialization).trim();
    }
    if (phone !== undefined) {
      const cleanPhone = String(phone).trim();
      if (cleanPhone && !/^\d{10}$/.test(cleanPhone)) {
        return res.status(400).json({ success: false, message: 'Phone must be a 10-digit number.' });
      }
      doctor.phone = cleanPhone;
    }
    if (email !== undefined) {
      doctor.email = String(email).trim().toLowerCase();
    }
    if (consultationFee !== undefined) {
      const feeNum = Number(consultationFee);
      if (Number.isNaN(feeNum) || feeNum < 100 || feeNum > 5000) {
        return res.status(400).json({
          success: false,
          message: 'Consultation fee must be between 100 and 5000.',
        });
      }
      doctor.consultationFee = feeNum;
    }
    if (avatar !== undefined) {
      doctor.avatar = String(avatar).trim();
    }

    await doctor.save();

    const userUpdates = {};
    if (name !== undefined) userUpdates.name = doctor.name;
    if (phone !== undefined && doctor.phone) userUpdates.phone = doctor.phone;
    const updatedUser = Object.keys(userUpdates).length
      ? await User.findByIdAndUpdate(req.user.id, { $set: userUpdates }, { new: true }).select(
          'name email phone role'
        )
      : await User.findById(req.user.id).select('name email phone role').lean();

    cache.del(DOCTORS_CACHE_KEY);

    return res.status(200).json({
      success: true,
      doctor,
      user: updatedUser,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getDoctorDashboard,
  getDoctorAppointments,
  getDoctorSchedule,
  updateDoctorAvailability,
  getDoctorProfile,
  updateDoctorProfile,
};
