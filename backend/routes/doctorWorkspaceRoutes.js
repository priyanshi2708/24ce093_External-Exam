const express = require('express');
const {
  getDoctorAppointments,
  getDoctorDashboard,
  getDoctorProfile,
  getDoctorSchedule,
  updateDoctorAvailability,
  updateDoctorProfile,
} = require('../controllers/doctorWorkspaceController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');

const router = express.Router();

router.use(authGuard, authorize('doctor'));

router.get('/dashboard', getDoctorDashboard);
router.get('/appointments', getDoctorAppointments);
router.get('/schedule', getDoctorSchedule);
router.patch('/availability', updateDoctorAvailability);
router.get('/profile', getDoctorProfile);
router.patch('/profile', updateDoctorProfile);

module.exports = router;
