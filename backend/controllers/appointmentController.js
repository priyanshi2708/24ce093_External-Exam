const crypto = require('crypto');
const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const appointmentEvents = require('../events/appointmentEvents');
const resolveDoctorForUser = require('../utils/resolveDoctor');

const NEXT_STATUS_MAP = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

const UTC_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function generateAppointmentNo(utcDate) {
  const y = utcDate.getUTCFullYear();
  const m = String(utcDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(utcDate.getUTCDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `MS-${y}${m}${d}-${suffix}`;
}

function formatAppointmentResponse(apptDoc) {
  const obj = typeof apptDoc.toObject === 'function' ? apptDoc.toObject() : apptDoc;
  const formatted = {
    ...obj,
    doctorName: obj.doctorId?.name || obj.doctorName || 'Doctor',
    doctorSpecialization: obj.doctorId?.specialization || undefined,
  };
  if (obj.patientId && typeof obj.patientId === 'object' && obj.patientId.name) {
    formatted.patientName = obj.patientId.name;
    formatted.patientEmail = obj.patientId.email;
    formatted.patientPhone = obj.patientId.phone;
  }
  return formatted;
}

async function bookAppointment(req, res, next) {
  try {
    const { doctorId, timeSlot, visitType } = req.body;
    const appointmentDate = req.normalizedAppointmentDate;

    const doctor = await Doctor.findById(doctorId);
    if (!doctor || doctor.isActive === false) {
      return res.status(400).json({
        success: false,
        message: 'Selected doctor does not exist or is inactive.',
      });
    }

    if (!doctor.isAvailable) {
      return res.status(400).json({
        success: false,
        message: 'Selected doctor is currently unavailable.',
      });
    }

    if (Array.isArray(doctor.workingDays) && doctor.workingDays.length > 0) {
      const weekday = UTC_WEEKDAYS[appointmentDate.getUTCDay()];
      if (!doctor.workingDays.includes(weekday)) {
        return res.status(400).json({
          success: false,
          message: `Selected doctor does not work on ${weekday}.`,
        });
      }
    }

    if (Array.isArray(doctor.availableSlots) && doctor.availableSlots.length > 0) {
      if (!doctor.availableSlots.includes(timeSlot)) {
        return res.status(400).json({
          success: false,
          message: `Time slot ${timeSlot} is not offered by ${doctor.name}.`,
        });
      }
    }

    const existingClash = await Appointment.findOne({
      doctorId,
      date: appointmentDate,
      timeSlot,
      status: { $ne: 'cancelled' },
    });

    if (existingClash) {
      return res.status(409).json({
        success: false,
        message: 'This time slot is already booked for the selected doctor.',
      });
    }

    // Server-side fee calculation (ignores any client-provided fee)
    const fee =
      visitType === 'video'
        ? Math.round(doctor.consultationFee * 0.8)
        : doctor.consultationFee;

    let appointmentNo = generateAppointmentNo(appointmentDate);
    while (await Appointment.exists({ appointmentNo })) {
      appointmentNo = generateAppointmentNo(appointmentDate);
    }

    const savedAppointment = await Appointment.create({
      appointmentNo,
      patientId: req.user.id,
      doctorId: doctor._id,
      date: appointmentDate,
      timeSlot,
      visitType,
      fee,
      status: 'booked',
    });

    // Fire-and-forget asynchronous reminder event (must not block HTTP 201)
    appointmentEvents.emit('appointment-booked', {
      appointmentNo: savedAppointment.appointmentNo,
      doctorName: doctor.name,
      date: savedAppointment.date,
      timeSlot: savedAppointment.timeSlot,
    });

    return res.status(201).json({
      success: true,
      appointmentNo: savedAppointment.appointmentNo,
      appointment: {
        ...savedAppointment.toObject(),
        doctorName: doctor.name,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getMyAppointments(req, res, next) {
  try {
    const filter = req.user.role === 'admin' ? {} : { patientId: req.user.id };
    const query = Appointment.find(filter)
      .sort({ date: -1, createdAt: -1 })
      .populate('doctorId', 'name specialization');

    if (req.user.role === 'admin') {
      query.populate('patientId', 'name email phone');
    }

    const records = await query.lean();
    const appointments = records.map(formatAppointmentResponse);

    return res.status(200).json({
      success: true,
      appointments,
    });
  } catch (err) {
    return next(err);
  }
}

async function findAppointmentByParam(idParam) {
  if (mongoose.Types.ObjectId.isValid(idParam)) {
    return Appointment.findById(idParam);
  }
  return Appointment.findOne({ appointmentNo: idParam });
}

async function cancelAppointment(req, res, next) {
  try {
    const appointment = await findAppointmentByParam(req.params.id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.',
      });
    }

    if (req.user.role === 'patient' && String(appointment.patientId) !== String(req.user.id)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only cancel your own appointments.',
      });
    }

    if (req.user.role === 'doctor') {
      const myDoctor = await resolveDoctorForUser(req.user.id);
      if (!myDoctor || String(myDoctor._id) !== String(appointment.doctorId)) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: you can only cancel appointments assigned to you.',
        });
      }
    }

    if (appointment.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel an appointment with status "${appointment.status}". Only booked appointments can be cancelled.`,
      });
    }

    appointment.status = 'cancelled';
    await appointment.save();
    await appointment.populate('doctorId', 'name specialization');
    if (req.user.role === 'admin' || req.user.role === 'doctor') {
      await appointment.populate('patientId', 'name email phone');
    }

    return res.status(200).json({
      success: true,
      appointment: formatAppointmentResponse(appointment),
    });
  } catch (err) {
    return next(err);
  }
}

async function updateAppointmentStatus(req, res, next) {
  try {
    const appointment = await findAppointmentByParam(req.params.id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.',
      });
    }

    if (req.user.role === 'doctor') {
      const myDoctor = await resolveDoctorForUser(req.user.id);
      if (!myDoctor || String(myDoctor._id) !== String(appointment.doctorId)) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: you can only update appointments assigned to you.',
        });
      }
    }

    const expectedNextStatus = NEXT_STATUS_MAP[appointment.status];
    if (!expectedNextStatus) {
      return res.status(400).json({
        success: false,
        message: `Appointment in status "${appointment.status}" cannot be transitioned further.`,
      });
    }

    const requestedStatus = req.body?.status;
    if (!requestedStatus || requestedStatus !== expectedNextStatus) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from "${appointment.status}". Allowed next status is "${expectedNextStatus}".`,
      });
    }

    appointment.status = expectedNextStatus;
    await appointment.save();
    await appointment.populate('doctorId', 'name specialization');
    await appointment.populate('patientId', 'name email phone');

    return res.status(200).json({
      success: true,
      appointment: formatAppointmentResponse(appointment),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  bookAppointment,
  getMyAppointments,
  cancelAppointment,
  updateAppointmentStatus,
  formatAppointmentResponse,
};
