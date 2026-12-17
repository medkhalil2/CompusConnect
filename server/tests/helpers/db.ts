import mongoose from 'mongoose';
import { connectDb } from '../../src/db/connect';
import { env } from '../../src/config/env';

/** Registers lifecycle hooks giving each Jest worker its own database on the local mongod. */
export function withDb(): void {
  const dbName = `campusconnect_test_${process.env['JEST_WORKER_ID'] ?? '0'}`;

  beforeAll(async () => {
    await connectDb(env.MONGODB_URI, dbName);
    // Indexes build in the background; a unique-index race test is meaningless (and flaky) until they exist.
    await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  });

  afterEach(async () => {
    const collections = await mongoose.connection.db!.collections();
    await Promise.all(collections.map((c) => c.deleteMany({})));
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
}
