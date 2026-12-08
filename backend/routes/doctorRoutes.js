const express = require('express');
const {
  getDoctorBookedSlots,
  getDoctors,
  toggleDoctorAvailability,
} = require('../controllers/doctorController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');

const router = express.Router();

router.get('/', getDoctors);
router.get('/:id/booked-slots', getDoctorBookedSlots);
router.patch('/:id', authGuard, authorize('doctor', 'admin'), toggleDoctorAvailability);

module.exports = router;
