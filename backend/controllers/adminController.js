const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const User = require('../models/User');
const { cache, DOCTORS_CACHE_KEY } = require('../config/cache');
const { ALLOWED_SLOTS } = require('../models/Appointment');
const { WORKING_DAYS } = require('../models/Doctor');
const { parseUtcMidnight } = require('../middleware/validateAppointment');
const { formatAppointmentResponse } = require('./appointmentController');

const UTC_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getTodayUtcMidnight() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

async function getAdminOverview(req, res, next) {
  try {
    const todayUtc = getTodayUtcMidnight();

    const [
      totalAppointments,
      todayAppointments,
      upcomingAppointments,
      completedAppointments,
      cancelledAppointments,
      totalPatients,
      totalDoctors,
      availableDoctors,
      unavailableDoctors,
      conflictGroups,
    ] = await Promise.all([
      Appointment.countDocuments({}),
      Appointment.countDocuments({ date: todayUtc }),
      Appointment.countDocuments({
        date: { $gte: todayUtc },
        status: { $in: ['booked', 'checked-in', 'in-consultation'] },
      }),
      Appointment.countDocuments({ status: 'completed' }),
      Appointment.countDocuments({ status: 'cancelled' }),
      User.countDocuments({ role: 'patient' }),
      Doctor.countDocuments({}),
      Doctor.countDocuments({ isAvailable: true, isActive: { $ne: false } }),
      Doctor.countDocuments({ $or: [{ isAvailable: false }, { isActive: false }] }),
      Appointment.aggregate([
        { $match: { status: { $ne: 'cancelled' } } },
        {
          $group: {
            _id: { doctorId: '$doctorId', date: '$date', timeSlot: '$timeSlot' },
            count: { $sum: 1 },
          },
        },
        { $match: { count: { $gt: 1 } } },
      ]),
    ]);

    return res.status(200).json({
      success: true,
      overview: {
        totalAppointments,
        todayAppointments,
        upcomingAppointments,
        completedAppointments,
        cancelledAppointments,
        totalPatients,
        totalDoctors,
        availableDoctors,
        unavailableDoctors,
        conflictCount: conflictGroups.length,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getAdminAppointments(req, res, next) {
  try {
    const {
      search = '',
      date = '',
      status = 'All',
      visitType = 'All',
      doctorId = '',
      patientId = '',
      page = '1',
      limit = '10',
    } = req.query;

    const queryFilter = {};

    if (status && status !== 'All') {
      if (status === 'upcoming') {
        queryFilter.date = { $gte: getTodayUtcMidnight() };
        queryFilter.status = { $in: ['booked', 'checked-in', 'in-consultation'] };
      } else {
        queryFilter.status = status;
      }
    }

    if (visitType && visitType !== 'All') {
      queryFilter.visitType = visitType;
    }

    if (date) {
      if (date === 'today') {
        queryFilter.date = getTodayUtcMidnight();
      } else {
        const parsedDate = parseUtcMidnight(date);
        if (!parsedDate) {
          return res.status(400).json({ success: false, message: 'Invalid date filter.' });
        }
        queryFilter.date = parsedDate;
      }
    }

    if (doctorId && mongoose.Types.ObjectId.isValid(doctorId)) {
      queryFilter.doctorId = doctorId;
    }

    if (patientId && mongoose.Types.ObjectId.isValid(patientId)) {
      queryFilter.patientId = patientId;
    }

    const allMatched = await Appointment.find(queryFilter)
      .sort({ date: -1, createdAt: -1 })
      .populate('doctorId', 'name specialization consultationFee isAvailable')
      .populate('patientId', 'name email phone isActive')
      .lean();

    const searchTerm = String(search).trim().toLowerCase();
    const searched = searchTerm
      ? allMatched.filter((appt) => {
          const pName = (appt.patientId?.name || '').toLowerCase();
          const dName = (appt.doctorId?.name || '').toLowerCase();
          const apptNo = (appt.appointmentNo || '').toLowerCase();
          return (
            pName.includes(searchTerm) ||
            dName.includes(searchTerm) ||
            apptNo.includes(searchTerm)
          );
        })
      : allMatched;

    // Identify any duplicate non-cancelled (doctorId, date, timeSlot) slots
    const slotKeyCounts = {};
    for (const appt of searched) {
      if (appt.status === 'cancelled') continue;
      const key = `${appt.doctorId?._id || appt.doctorId}_${new Date(appt.date).toISOString().slice(0, 10)}_${appt.timeSlot}`;
      slotKeyCounts[key] = (slotKeyCounts[key] || 0) + 1;
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const total = searched.length;
    const totalPages = Math.max(1, Math.ceil(total / limitNum));
    const safePage = Math.min(pageNum, totalPages);
    const startIdx = (safePage - 1) * limitNum;
    const paginated = searched.slice(startIdx, startIdx + limitNum).map((appt) => {
      const formatted = formatAppointmentResponse(appt);
      const key = `${appt.doctorId?._id || appt.doctorId}_${new Date(appt.date).toISOString().slice(0, 10)}_${appt.timeSlot}`;
      formatted.hasConflict = appt.status !== 'cancelled' && (slotKeyCounts[key] || 0) > 1;
      return formatted;
    });

    return res.status(200).json({
      success: true,
      appointments: paginated,
      pagination: {
        total,
        page: safePage,
        limit: limitNum,
        totalPages,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getAdminDoctors(req, res, next) {
  try {
    const { search = '', specialization = 'All', availability = 'All' } = req.query;
    const todayUtc = getTodayUtcMidnight();

    const [doctors, apptStats] = await Promise.all([
      Doctor.find().sort({ name: 1 }).lean(),
      Appointment.aggregate([
        {
          $group: {
            _id: '$doctorId',
            totalAppointments: { $sum: 1 },
            upcomingAppointments: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $gte: ['$date', todayUtc] },
                      { $in: ['$status', ['booked', 'checked-in', 'in-consultation']] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),
    ]);

    const statsMap = {};
    for (const row of apptStats) {
      statsMap[String(row._id)] = {
        totalAppointments: row.totalAppointments,
        upcomingAppointments: row.upcomingAppointments,
      };
    }

    const term = String(search).trim().toLowerCase();
    const enriched = doctors
      .map((doc) => ({
        ...doc,
        totalAppointments: statsMap[String(doc._id)]?.totalAppointments || 0,
        upcomingAppointments: statsMap[String(doc._id)]?.upcomingAppointments || 0,
      }))
      .filter((doc) => {
        if (
          term &&
          !doc.name.toLowerCase().includes(term) &&
          !doc.specialization.toLowerCase().includes(term)
        ) {
          return false;
        }
        if (specialization !== 'All' && doc.specialization !== specialization) {
          return false;
        }
        if (availability === 'available' && (!doc.isAvailable || doc.isActive === false)) {
          return false;
        }
        if (availability === 'unavailable' && doc.isAvailable && doc.isActive !== false) {
          return false;
        }
        return true;
      });

    return res.status(200).json({
      success: true,
      doctors: enriched,
    });
  } catch (err) {
    return next(err);
  }
}

async function createAdminDoctor(req, res, next) {
  let createdUserId = null;
  try {
    const {
      name,
      specialization,
      consultationFee,
      phone = '',
      email = '',
      password = '',
      isAvailable = true,
      isActive = true,
      workingDays,
      availableSlots,
      avatar = '',
    } = req.body || {};

    if (!name || !specialization || consultationFee === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Doctor name, specialization, and consultationFee are required.',
      });
    }

    const feeNum = Number(consultationFee);
    if (Number.isNaN(feeNum) || feeNum < 100 || feeNum > 5000) {
      return res.status(400).json({
        success: false,
        message: 'Consultation fee must be between 100 and 5000.',
      });
    }

    const cleanPhone = String(phone).trim();
    if (cleanPhone && !/^\d{10}$/.test(cleanPhone)) {
      return res.status(400).json({
        success: false,
        message: 'Phone number must be 10 digits.',
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    if (password) {
      if (!cleanEmail || !cleanPhone) {
        return res.status(400).json({
          success: false,
          message: 'Email and 10-digit phone are required when creating a doctor login account.',
        });
      }
      if (String(password).length < 6) {
        return res.status(400).json({
          success: false,
          message: 'Doctor login password must be at least 6 characters.',
        });
      }
      const exists = await User.findOne({ email: cleanEmail });
      if (exists) {
        return res.status(409).json({
          success: false,
          message: 'A user account with this email already exists.',
        });
      }
      const hashedPassword = await bcrypt.hash(String(password), 10);
      const userDoc = await User.create({
        name: String(name).trim(),
        email: cleanEmail,
        password: hashedPassword,
        phone: cleanPhone,
        role: 'doctor',
        isActive: Boolean(isActive),
      });
      createdUserId = userDoc._id;
    }

    const validDays =
      Array.isArray(workingDays) && workingDays.length > 0
        ? workingDays.filter((d) => WORKING_DAYS.includes(d))
        : [...WORKING_DAYS];
    const validSlots =
      Array.isArray(availableSlots) && availableSlots.length > 0
        ? availableSlots.filter((s) => ALLOWED_SLOTS.includes(s))
        : [...ALLOWED_SLOTS];

    const doctor = await Doctor.create({
      userId: createdUserId,
      name: String(name).trim(),
      specialization: String(specialization).trim(),
      consultationFee: feeNum,
      phone: cleanPhone,
      email: cleanEmail,
      avatar: String(avatar || '').trim(),
      isAvailable: Boolean(isAvailable),
      isActive: Boolean(isActive),
      workingDays: validDays,
      availableSlots: validSlots,
    });

    cache.del(DOCTORS_CACHE_KEY);

    return res.status(201).json({
      success: true,
      doctor,
    });
  } catch (err) {
    if (createdUserId) {
      await User.deleteOne({ _id: createdUserId }).catch(() => {});
    }
    return next(err);
  }
}

async function updateAdminDoctor(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid doctor ID.' });
    }

    const doctor = await Doctor.findById(id);
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor not found.' });
    }

    const {
      name,
      specialization,
      consultationFee,
      phone,
      email,
      isAvailable,
      isActive,
      workingDays,
      availableSlots,
      avatar,
    } = req.body || {};

    if (name !== undefined) {
      if (!String(name).trim()) {
        return res.status(400).json({ success: false, message: 'Doctor name cannot be empty.' });
      }
      doctor.name = String(name).trim();
    }

    if (specialization !== undefined) {
      if (!String(specialization).trim()) {
        return res.status(400).json({ success: false, message: 'Specialization cannot be empty.' });
      }
      doctor.specialization = String(specialization).trim();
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

    if (avatar !== undefined) {
      doctor.avatar = String(avatar).trim();
    }

    if (isAvailable !== undefined) {
      doctor.isAvailable = Boolean(isAvailable);
    }

    if (isActive !== undefined) {
      doctor.isActive = Boolean(isActive);
    }

    if (Array.isArray(workingDays)) {
      const validDays = workingDays.filter((d) => WORKING_DAYS.includes(d));
      if (validDays.length === 0) {
        return res.status(400).json({ success: false, message: 'Select at least one working day.' });
      }
      doctor.workingDays = validDays;
    }

    if (Array.isArray(availableSlots)) {
      const validSlots = availableSlots.filter((s) => ALLOWED_SLOTS.includes(s));
      if (validSlots.length === 0) {
        return res.status(400).json({ success: false, message: 'Select at least one time slot.' });
      }
      doctor.availableSlots = validSlots;
    }

    await doctor.save();

    if (doctor.userId) {
      const userUpdates = {};
      if (name !== undefined) userUpdates.name = doctor.name;
      if (phone !== undefined && doctor.phone) userUpdates.phone = doctor.phone;
      if (isActive !== undefined) userUpdates.isActive = doctor.isActive;
      if (Object.keys(userUpdates).length > 0) {
        await User.findByIdAndUpdate(doctor.userId, { $set: userUpdates });
      }
    }

    cache.del(DOCTORS_CACHE_KEY);

    return res.status(200).json({
      success: true,
      doctor,
    });
  } catch (err) {
    return next(err);
  }
}

async function getAdminDoctorSchedule(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid doctor ID.' });
    }

    const doctor = await Doctor.findById(id).lean();
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor not found.' });
    }

    const appointments = await Appointment.find({
      doctorId: id,
      status: { $ne: 'cancelled' },
    })
      .sort({ date: 1, timeSlot: 1 })
      .populate('patientId', 'name email phone')
      .lean();

    return res.status(200).json({
      success: true,
      doctor,
      appointments: appointments.map(formatAppointmentResponse),
    });
  } catch (err) {
    return next(err);
  }
}

async function updateAdminDoctorSchedule(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid doctor ID.' });
    }

    const doctor = await Doctor.findById(id);
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor not found.' });
    }

    const { isAvailable, workingDays, availableSlots } = req.body || {};
    const todayUtc = getTodayUtcMidnight();

    const activeFuture = await Appointment.find({
      doctorId: id,
      date: { $gte: todayUtc },
      status: { $in: ['booked', 'checked-in', 'in-consultation'] },
    }).lean();

    if (Array.isArray(workingDays)) {
      const validDays = workingDays.filter((d) => WORKING_DAYS.includes(d));
      if (validDays.length === 0) {
        return res.status(400).json({ success: false, message: 'At least one working day is required.' });
      }
      const conflictDay = activeFuture.find(
        (appt) => !validDays.includes(UTC_WEEKDAYS[new Date(appt.date).getUTCDay()])
      );
      if (conflictDay) {
        return res.status(409).json({
          success: false,
          message: `Cannot disable ${UTC_WEEKDAYS[new Date(conflictDay.date).getUTCDay()]} because active appointment ${conflictDay.appointmentNo} is already booked.`,
        });
      }
      doctor.workingDays = validDays;
    }

    if (Array.isArray(availableSlots)) {
      const validSlots = availableSlots.filter((s) => ALLOWED_SLOTS.includes(s));
      if (validSlots.length === 0) {
        return res.status(400).json({ success: false, message: 'At least one time slot is required.' });
      }
      const conflictSlot = activeFuture.find((appt) => !validSlots.includes(appt.timeSlot));
      if (conflictSlot) {
        return res.status(409).json({
          success: false,
          message: `Cannot remove slot ${conflictSlot.timeSlot} because active appointment ${conflictSlot.appointmentNo} is already booked.`,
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

async function getAdminPatients(req, res, next) {
  try {
    const { search = '' } = req.query;
    const todayUtc = getTodayUtcMidnight();

    const [patients, apptStats] = await Promise.all([
      User.find({ role: 'patient' }).select('name email phone role isActive createdAt').sort({ createdAt: -1 }).lean(),
      Appointment.aggregate([
        {
          $group: {
            _id: '$patientId',
            totalAppointments: { $sum: 1 },
            upcomingAppointments: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $gte: ['$date', todayUtc] },
                      { $in: ['$status', ['booked', 'checked-in', 'in-consultation']] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            completedAppointments: {
              $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
            },
            cancelledAppointments: {
              $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] },
            },
          },
        },
      ]),
    ]);

    const statsMap = {};
    for (const row of apptStats) {
      statsMap[String(row._id)] = row;
    }

    const term = String(search).trim().toLowerCase();
    const list = patients
      .map((p) => {
        const st = statsMap[String(p._id)] || {};
        return {
          ...p,
          isActive: p.isActive !== false,
          totalAppointments: st.totalAppointments || 0,
          upcomingAppointments: st.upcomingAppointments || 0,
          completedAppointments: st.completedAppointments || 0,
          cancelledAppointments: st.cancelledAppointments || 0,
        };
      })
      .filter((p) => {
        if (!term) return true;
        return (
          p.name.toLowerCase().includes(term) ||
          p.email.toLowerCase().includes(term) ||
          (p.phone || '').includes(term)
        );
      });

    return res.status(200).json({
      success: true,
      patients: list,
    });
  } catch (err) {
    return next(err);
  }
}

async function getAdminPatientById(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid patient ID.' });
    }

    const patient = await User.findOne({ _id: id, role: 'patient' })
      .select('name email phone role isActive createdAt')
      .lean();
    if (!patient) {
      return res.status(404).json({ success: false, message: 'Patient not found.' });
    }

    const appointments = await Appointment.find({ patientId: id })
      .sort({ date: -1, createdAt: -1 })
      .populate('doctorId', 'name specialization')
      .lean();

    return res.status(200).json({
      success: true,
      patient: { ...patient, isActive: patient.isActive !== false },
      appointments: appointments.map(formatAppointmentResponse),
    });
  } catch (err) {
    return next(err);
  }
}

async function updateAdminPatient(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid patient ID.' });
    }

    const patient = await User.findOne({ _id: id, role: 'patient' });
    if (!patient) {
      return res.status(404).json({ success: false, message: 'Patient not found.' });
    }

    const { name, phone, isActive } = req.body || {};
    if (name !== undefined) {
      if (!String(name).trim()) {
        return res.status(400).json({ success: false, message: 'Name cannot be empty.' });
      }
      patient.name = String(name).trim();
    }
    if (phone !== undefined) {
      if (!/^\d{10}$/.test(String(phone).trim())) {
        return res.status(400).json({ success: false, message: 'Phone must be a 10-digit number.' });
      }
      patient.phone = String(phone).trim();
    }
    if (isActive !== undefined) {
      patient.isActive = Boolean(isActive);
    }

    await patient.save();

    return res.status(200).json({
      success: true,
      patient: {
        _id: patient._id,
        name: patient.name,
        email: patient.email,
        phone: patient.phone,
        role: patient.role,
        isActive: patient.isActive,
        createdAt: patient.createdAt,
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getAdminOverview,
  getAdminAppointments,
  getAdminDoctors,
  createAdminDoctor,
  updateAdminDoctor,
  getAdminDoctorSchedule,
  updateAdminDoctorSchedule,
  getAdminPatients,
  getAdminPatientById,
  updateAdminPatient,
};
