require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const Doctor = require('./models/Doctor');

const SEED_DOCTORS = [
  {
    name: 'Dr. Ananya Sharma',
    specialization: 'Cardiology',
    consultationFee: 800,
    isAvailable: true,
  },
  {
    name: 'Dr. Rohan Mehta',
    specialization: 'Dermatology',
    consultationFee: 500,
    isAvailable: true,
  },
  {
    name: 'Dr. Priya Nair',
    specialization: 'Pediatrics',
    consultationFee: 600,
    isAvailable: true,
  },
  {
    name: 'Dr. Vikram Kulkarni',
    specialization: 'Orthopedics',
    consultationFee: 700,
    isAvailable: false,
  },
];

async function seedDoctors() {
  try {
    await connectDB();

    let inserted = 0;
    let skipped = 0;

    for (const doc of SEED_DOCTORS) {
      const existing = await Doctor.findOne({
        name: doc.name,
        specialization: doc.specialization,
      });

      if (existing) {
        skipped += 1;
      } else {
        await Doctor.create(doc);
        inserted += 1;
      }
    }

    console.log(`Doctor seed complete. Inserted: ${inserted}, Skipped existing: ${skipped}`);
  } catch (err) {
    console.error('Error seeding doctors:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
}

seedDoctors();
