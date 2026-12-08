const Doctor = require('../models/Doctor');
const User = require('../models/User');

async function resolveDoctorForUser(userId) {
  let doctor = await Doctor.findOne({ userId });
  if (doctor) return doctor;

  const user = await User.findById(userId).select('name email phone role').lean();
  if (!user || user.role !== 'doctor') return null;

  doctor = await Doctor.findOne({
    $or: [
      { email: user.email },
      { name: user.name },
    ],
  });

  if (doctor && !doctor.userId) {
    doctor.userId = user._id;
    if (!doctor.email) doctor.email = user.email;
    if (!doctor.phone) doctor.phone = user.phone;
    await doctor.save();
  }

  return doctor;
}

module.exports = resolveDoctorForUser;
