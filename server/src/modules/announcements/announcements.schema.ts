import { z } from 'zod';
import { ANNOUNCEMENT_PRIORITIES, ANNOUNCEMENT_TYPES } from '../../models/announcement.model';

const isoDate = z.iso.datetime({ offset: true }).pipe(z.coerce.date());
const objectId = z.string().regex(/^[0-9a-f]{24}$/i);
const text = (max: number) => z.string().trim().min(1).max(max);

const attachment = z.object({ name: text(200), url: z.string().max(2048), type: z.string().max(100), size: z.number().min(0) });

const fields = {
  title: text(200),
  content: text(10000),
  priority: z.enum(ANNOUNCEMENT_PRIORITIES),
  isPinned: z.boolean(),
  publishAt: isoDate,
  expireAt: isoDate,
  attachments: z.array(attachment).max(20),
};

// z.object strips unknown keys: authorId, authorName and authorRole in a body never reach the service.
export const createAnnouncementSchema = z
  .object({
    title: fields.title,
    content: fields.content,
    type: z.enum(ANNOUNCEMENT_TYPES),
    clubId: objectId.optional(),
    eventId: objectId.optional(),
    priority: fields.priority.optional(),
    isPinned: fields.isPinned.optional(),
    publishAt: fields.publishAt.optional(),
    expireAt: fields.expireAt.optional(),
    attachments: fields.attachments.optional(),
  })
  .superRefine((a, ctx) => {
    if (a.type === 'club' && !a.clubId) ctx.addIssue({ code: 'custom', path: ['clubId'], message: 'clubId is required for a club announcement' });
    if (a.type === 'event' && !a.eventId) ctx.addIssue({ code: 'custom', path: ['eventId'], message: 'eventId is required for an event announcement' });
  });

/** `type`, `clubId` and `eventId` are fixed at creation: changing them would sidestep the type-scoped authorization. */
export const updateAnnouncementSchema = z
  .object(fields)
  .partial()
  .extend({ expireAt: fields.expireAt.nullable().optional() });

export const listAnnouncementsQuerySchema = z.object({
  type: z.enum(ANNOUNCEMENT_TYPES).optional(),
  clubId: objectId.optional(),
  isPinned: z.stringbool().optional(),
  // Out-of-range values are clamped by the service, not rejected.
  page: z.coerce.number().int().optional(),
  limit: z.coerce.number().int().optional(),
});

export type CreateAnnouncementInput = z.infer<typeof createAnnouncementSchema>;
export type UpdateAnnouncementInput = z.infer<typeof updateAnnouncementSchema>;
export type ListAnnouncementsQuery = z.infer<typeof listAnnouncementsQuerySchema>;
