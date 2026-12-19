import mongoose from 'mongoose';

const globalState = globalThis as typeof globalThis & {
  mongooseConnection?: Promise<typeof mongoose>;
};

export default async function connectToDatabase() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('Database connection is not configured (MONGODB_URI).');
  }

  if (mongoose.connection.readyState === 1) return mongoose;

  if (!globalState.mongooseConnection) {
    globalState.mongooseConnection = mongoose.connect(uri, {
      dbName: process.env.MONGODB_DB || 'chargesense',
      bufferCommands: false,
      // Reuse a bounded pool on warm functions without holding idle Atlas sockets.
      maxPoolSize: 10,
      minPoolSize: 0,
      maxIdleTimeMS: 60000,
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
    });
  }

  const pending = globalState.mongooseConnection;
  try {
    return await pending;
  } finally {
    if (globalState.mongooseConnection === pending) globalState.mongooseConnection = undefined;
  }
}
