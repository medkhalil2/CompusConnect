import { Announcement, Event } from '../models';
import { fanOutAnnouncement, type AnnouncementRecord } from '../modules/announcements/announcements.service';
import { notifyRegistrants } from '../modules/notifications/notifications.service';

const WINDOW_MS = 24 * 3600_000;

/**
 * Reminds confirmed registrants of every published event starting within the next 24 hours. A pure function
 * of `now`. Each event is claimed by stamping `reminderSentAt` BEFORE anyone is notified, so two scans (or a
 * restart mid-scan) can never send the same reminder twice; the cost is that a crash between claim and send
 * loses that one reminder rather than duplicating it. Returns how many events it stamped.
 */
export async function runReminderScan(now: Date): Promise<number> {
  const due = { status: 'published', reminderSentAt: null, startDate: { $gte: now, $lte: new Date(now.getTime() + WINDOW_MS) } };
  let stamped = 0;
  for (;;) {
    const event = await Event.findOneAndUpdate(due, { $set: { reminderSentAt: now } }, { sort: { startDate: 1 } }).select('title startDate').lean();
    if (!event) return stamped;
    stamped += 1;
    await notifyRegistrants(event._id, ['confirmed'], {
      type: 'event_reminder',
      title: 'Event starting soon',
      message: `"${event.title}" starts within 24 hours.`,
      data: { eventId: String(event._id) },
    });
  }
}

/**
 * Notifies for announcements that were scheduled in the future when created (flagged `notifyPending`) and
 * whose `publishAt` has now arrived. The flag is cleared as the claim, so each announcement fans out once.
 * Rows published before this existed carry no flag and are never re-announced. Returns how many it sent.
 */
export async function publishDueAnnouncements(now: Date): Promise<number> {
  let sent = 0;
  for (;;) {
    const a = await Announcement.findOneAndUpdate({ notifyPending: true, publishAt: { $lte: now } }, { $unset: { notifyPending: 1 } }).lean<AnnouncementRecord>();
    if (!a) return sent;
    sent += 1;
    await fanOutAnnouncement(a);
  }
}
