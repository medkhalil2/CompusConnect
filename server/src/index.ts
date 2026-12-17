import { createApp } from './app';
import { env } from './config/env';
import { connectDb } from './db/connect';

async function main(): Promise<void> {
  await connectDb(env.MONGODB_URI, env.MONGODB_DB);
  createApp().listen(env.PORT, () => console.log(`API listening on :${env.PORT}`));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
