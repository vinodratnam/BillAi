import mongoose from 'mongoose';

/**
 * Connect to MongoDB using the provided URI.
 */
export async function connectDB(uri) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  return mongoose.connection;
}
