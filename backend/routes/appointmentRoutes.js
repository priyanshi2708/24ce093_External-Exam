const express = require('express');
const {
  bookAppointment,
  cancelAppointment,
  getMyAppointments,
  updateAppointmentStatus,
} = require('../controllers/appointmentController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateAppointment = require('../middleware/validateAppointment');

const router = express.Router();

router.post('/', authGuard, authorize('patient'), validateAppointment, bookAppointment);
router.get('/my', authGuard, authorize('patient', 'admin'), getMyAppointments);
router.patch('/:id/cancel', authGuard, authorize('patient', 'admin', 'doctor'), cancelAppointment);
router.patch('/:id/status', authGuard, authorize('doctor', 'admin'), updateAppointmentStatus);

module.exports = router;
