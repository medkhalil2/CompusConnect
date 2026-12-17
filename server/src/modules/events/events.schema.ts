import { z } from 'zod';
import { EVENT_CATEGORIES, EVENT_STATUSES } from '../../models/event.model';

const isoDate = z.iso.datetime({ offset: true }).pipe(z.coerce.date());
const text = (max: number) => z.string().trim().min(1).max(max);

const agenda = z.object({
  time: z.string().max(50),
  duration: z.string().max(50),
  title: text(200),
  location: z.string().max(200),
  description: z.string().max(2000).optional(),
});
const speaker = z.object({ name: text(120), role: z.string().max(120), org: z.string().max(120), avatarUrl: z.string().max(2048) });
const prerequisite = z.object({ title: text(200), desc: z.string().max(1000), icon: z.string().max(100) });

// `0` and negatives are rejected; `null` means unlimited.
const maxCapacity = z.number().int().min(1).nullable();

const fields = {
  title: text(200),
  description: text(10000),
  shortDescription: z.string().trim().max(300),
  category: z.enum(EVENT_CATEGORIES),
  status: z.enum(['draft', 'published'] satisfies (typeof EVENT_STATUSES)[number][]),
  coverImageUrl: z.string().max(2048),
  startDate: isoDate,
  endDate: isoDate,
  location: text(300),
  isOnline: z.boolean(),
  meetingUrl: z.url().max(2048),
  maxCapacity,
  waitlistEnabled: z.boolean(),
  tags: z.array(z.string().trim().min(1).max(50)).max(30),
  host: z.string().max(200),
  badge: z.string().max(100),
  agenda: z.array(agenda).max(50),
  speakers: z.array(speaker).max(50),
  perks: z.array(z.string().max(200)).max(50),
  prerequisites: z.array(prerequisite).max(50),
};

// z.object strips unknown keys: organizerId, counters and slug in a body never reach the service.
export const createEventSchema = z.object({
  title: fields.title,
  description: fields.description,
  category: fields.category,
  startDate: fields.startDate,
  endDate: fields.endDate,
  location: fields.location,
  clubId: z.string().regex(/^[0-9a-f]{24}$/i).optional(),
  shortDescription: fields.shortDescription.optional(),
  status: fields.status.optional(),
  coverImageUrl: fields.coverImageUrl.optional(),
  isOnline: fields.isOnline.optional(),
  meetingUrl: fields.meetingUrl.optional(),
  maxCapacity: fields.maxCapacity.optional(),
  waitlistEnabled: fields.waitlistEnabled.optional(),
  tags: fields.tags.optional(),
  host: fields.host.optional(),
  badge: fields.badge.optional(),
  agenda: fields.agenda.optional(),
  speakers: fields.speakers.optional(),
  perks: fields.perks.optional(),
  prerequisites: fields.prerequisites.optional(),
});

/** Status may also move to `cancelled`/`completed` on update. */
export const updateEventSchema = z.object(fields).partial().extend({ status: z.enum(EVENT_STATUSES).optional() });

export const listEventsQuerySchema = z.object({
  category: z.enum(EVENT_CATEGORIES).optional(),
  status: z.enum(EVENT_STATUSES).optional(),
  search: z.string().trim().max(200).optional(),
  clubId: z.string().regex(/^[0-9a-f]{24}$/i).optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  // Out-of-range values are clamped by the service, not rejected.
  page: z.coerce.number().int().optional(),
  limit: z.coerce.number().int().optional(),
  sortBy: z.enum(['startDate', 'createdAt', 'title']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;
