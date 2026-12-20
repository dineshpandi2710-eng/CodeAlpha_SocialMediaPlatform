require('dotenv').config();
const { connectDB, disconnectDB } = require('../config/db');
const { seedDatabase } = require('./seedData');

async function run() {
  const shouldReset = process.argv.includes('--reset');
  try {
    await connectDB();
    console.log(shouldReset ? '🧹 Resetting database and seeding demo data...' : '🌱 Seeding demo data...');
    const { users, posts, comments } = await seedDatabase({ reset: true });
    console.log(`✅ Seeded ${users.length} users, ${posts.length} posts, and ${comments.length} comments.`);
    console.log('\nDemo Account Credentials:');
    console.log('  Email:    maya@pulseloop.dev (or username: maya.patel)');
    console.log('  Password: Password123!');
    console.log('  (All demo accounts use Password123!)\n');
  } catch (err) {
    console.error('❌ Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

run();
