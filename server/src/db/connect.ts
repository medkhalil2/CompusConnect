import mongoose from 'mongoose';
import './plugins';

export async function connectDb(uri: string, dbName: string): Promise<void> {
  await mongoose.connect(uri, { dbName });
}
