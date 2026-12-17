import { createServer } from 'node:http';
import { createApp } from './app';
import { env } from './config/env';
import { connectDb } from './db/connect';
import { publishDueAnnouncements, runReminderScan } from './jobs/reminders';
import { createSocketServer } from './realtime/socket';

const SCAN_INTERVAL_MS = 5 * 60_000;

async function scan(): Promise<void> {
  const now = new Date();
  try {
    await runReminderScan(now);
    await publishDueAnnouncements(now);
  } catch (err) {
    console.error('scheduled scan failed', err);
  }
}

async function main(): Promise<void> {
  await connectDb(env.MONGODB_URI, env.MONGODB_DB);
  const httpServer = createServer(createApp());
  createSocketServer(httpServer);
  httpServer.listen(env.PORT, () => console.log(`API listening on :${env.PORT}`));
  // The only timer in the server. `unref` so it never holds the process open on shutdown.
  void scan();
  setInterval(() => void scan(), SCAN_INTERVAL_MS).unref();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
