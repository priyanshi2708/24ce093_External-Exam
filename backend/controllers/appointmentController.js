const crypto = require('crypto');
const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const appointmentEvents = require('../events/appointmentEvents');

const NEXT_STATUS_MAP = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

function generateAppointmentNo(utcDate) {
  const y = utcDate.getUTCFullYear();
  const m = String(utcDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(utcDate.getUTCDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `MS-${y}${m}${d}-${suffix}`;
}

function formatAppointmentResponse(apptDoc) {
  const obj = typeof apptDoc.toObject === 'function' ? apptDoc.toObject() : apptDoc;
  return {
    ...obj,
    doctorName: obj.doctorId?.name || obj.doctorName || 'Doctor',
  };
}

async function bookAppointment(req, res, next) {
  try {
    const { doctorId, timeSlot, visitType } = req.body;
    const appointmentDate = req.normalizedAppointmentDate;

    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      return res.status(400).json({
        success: false,
        message: 'Selected doctor does not exist.',
      });
    }

    if (!doctor.isAvailable) {
      return res.status(400).json({
        success: false,
        message: 'Selected doctor is currently unavailable.',
      });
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
    const records = await Appointment.find({ patientId: req.user.id })
      .sort({ date: -1, createdAt: -1 })
      .populate('doctorId', 'name specialization')
      .lean();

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

    if (String(appointment.patientId) !== String(req.user.id)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only cancel your own appointments.',
      });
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
};
