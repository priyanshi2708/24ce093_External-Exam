const express = require('express');
const {
  createAdminDoctor,
  getAdminAppointments,
  getAdminDoctorSchedule,
  getAdminDoctors,
  getAdminOverview,
  getAdminPatientById,
  getAdminPatients,
  updateAdminDoctor,
  updateAdminDoctorSchedule,
  updateAdminPatient,
} = require('../controllers/adminController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');

const router = express.Router();

router.use(authGuard, authorize('admin'));

router.get('/overview', getAdminOverview);
router.get('/appointments', getAdminAppointments);

router.get('/doctors', getAdminDoctors);
router.post('/doctors', createAdminDoctor);
router.put('/doctors/:id', updateAdminDoctor);
router.get('/doctors/:id/schedule', getAdminDoctorSchedule);
router.patch('/doctors/:id/schedule', updateAdminDoctorSchedule);

router.get('/patients', getAdminPatients);
router.get('/patients/:id', getAdminPatientById);
router.patch('/patients/:id', updateAdminPatient);

module.exports = router;
