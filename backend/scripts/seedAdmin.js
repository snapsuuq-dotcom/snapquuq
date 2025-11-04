const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const Admin = require('../models/Admin');

async function run() {
  const email = process.argv[2];
  const password = process.argv[3];

  if (!email || !password) {
    console.error('Usage: node scripts/seedAdmin.js <email> <password>');
    process.exit(1);
  }

  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error('MONGODB_URI is not set in .env');
    process.exit(1);
  }

  await mongoose.connect(mongoUri);
  try {
    const existing = await Admin.findOne({ email });
    if (existing) {
      existing.password = password; // will be hashed by pre-save hook
      await existing.save();
      console.log(`Updated admin password for ${email}`);
    } else {
      await Admin.create({ email, password });
      console.log(`Created admin ${email}`);
    }
    process.exit(0);
  } catch (err) {
    console.error('Seeding admin failed:', err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

run();


