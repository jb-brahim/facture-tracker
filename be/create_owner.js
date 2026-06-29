require('dotenv').config();
const mongoose = require('mongoose');

mongoose.connect(process.env.MONGO_URI).then(async () => {
  const User = require('./models/User');

  // Check if owner already exists
  const existing = await User.findOne({ role: 'owner' });
  if (existing) {
    console.log('Owner account already exists:', existing.email);
    await mongoose.disconnect();
    return;
  }

  const owner = await User.create({
    name: 'Owner',
    email: 'owner@sosab.com',
    password: 'owner123456',
    role: 'owner',
    status: 'active'
  });

  console.log('✅ Owner account created successfully!');
  console.log('   Email   :', owner.email);
  console.log('   Password: owner123456');
  console.log('   Role    :', owner.role);

  await mongoose.disconnect();
}).catch(e => console.error('Error:', e.message));
