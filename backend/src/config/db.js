import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from './env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let memoryServer = null;

export async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  let uri = env.mongodbUri;

  if (
    env.useInMemoryDb ||
    process.env.USE_IN_MEMORY_DB === 'true' ||
    env.isTest ||
    process.env.NODE_ENV === 'test'
  ) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const downloadDir = path.resolve(__dirname, '../../.cache/mongodb-binaries');
    memoryServer = await MongoMemoryServer.create({
      binary: { downloadDir },
    });
    uri = memoryServer.getUri();
    if (!env.isTest && process.env.NODE_ENV !== 'test') {
      console.log(`[DB] Connected to in-memory MongoDB at ${uri}`);
    }
  }

  await mongoose.connect(uri, {
    autoIndex: true,
    serverSelectionTimeoutMS: 5000,
  });

  if (!env.isTest && process.env.NODE_ENV !== 'test' && !env.useInMemoryDb) {
    console.log('[DB] Connected to MongoDB');
  }

  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
