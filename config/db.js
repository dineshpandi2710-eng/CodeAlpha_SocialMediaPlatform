const mongoose = require('mongoose');

let memoryServer = null;

/**
 * Connect to MongoDB using MONGODB_URI.
 * Optionally supports an in-memory MongoDB server when USE_IN_MEMORY_DB=true
 * (ideal for automated tests or quick demos without a local MongoDB install).
 */
async function connectDB() {
  const useInMemory = String(process.env.USE_IN_MEMORY_DB || '').toLowerCase() === 'true';
  const configuredUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/codealpha_social_media';

  mongoose.set('strictQuery', true);

  if (useInMemory) {
    return connectInMemoryDB();
  }

  try {
    const conn = await mongoose.connect(configuredUri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`✅ MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
    return { conn, mode: 'mongodb' };
  } catch (err) {
    console.error(`❌ MongoDB connection failed (${configuredUri}): ${err.message}`);
    throw err;
  }
}

async function connectInMemoryDB() {
  const { MongoMemoryServer } = require('mongodb-memory-server');
  memoryServer = await MongoMemoryServer.create({
    instance: { dbName: 'codealpha_social_media' },
  });
  const uri = memoryServer.getUri();
  const conn = await mongoose.connect(uri);
  console.log(`⚠️  Connected to IN-MEMORY MongoDB (${uri})`);
  console.log('   Data will reset when the server stops. Configure MONGODB_URI for persistent storage.');
  return { conn, mode: 'memory' };
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, connectInMemoryDB, disconnectDB };
