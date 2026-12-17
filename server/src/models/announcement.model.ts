import '../db/plugins';
import { Schema, model, type InferSchemaType } from 'mongoose';
import { STORED_ROLES } from './user.model';

export const ANNOUNCEMENT_TYPES = ['global', 'club', 'event', 'academic', 'emergency'] as const;
export const ANNOUNCEMENT_PRIORITIES = ['low', 'normal', 'high', 'urgent'] as const;

const attachmentSchema = new Schema({
  name: { type: String, required: true },
  url: { type: String, required: true },
  type: { type: String, required: true },
  size: { type: Number, required: true, min: 0 },
});

const announcementSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true },
    type: { type: String, enum: ANNOUNCEMENT_TYPES, required: true },
    priority: { type: String, enum: ANNOUNCEMENT_PRIORITIES, default: 'normal', required: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    authorName: { type: String, required: true },
    authorRole: { type: String, enum: STORED_ROLES, required: true },
    clubId: { type: Schema.Types.ObjectId, ref: 'Club' },
    clubName: String,
    eventId: { type: Schema.Types.ObjectId, ref: 'Event' },
    isPinned: { type: Boolean, default: false },
    publishAt: { type: Date, default: Date.now },
    // No TTL index: expiry is filtered at query time so authors can still see expired posts.
    expireAt: Date,
    /** Set when created with a future `publishAt`; the scheduler fans out and clears it once the post is due. */
    notifyPending: Boolean,
    attachments: [attachmentSchema],
  },
  { timestamps: true },
);

announcementSchema.index({ isPinned: -1, publishAt: -1 });
announcementSchema.index({ clubId: 1 });

export type AnnouncementAttrs = InferSchemaType<typeof announcementSchema>;
export const Announcement = model('Announcement', announcementSchema);
