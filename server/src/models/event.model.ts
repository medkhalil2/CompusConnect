import '../db/plugins';
import { Schema, model, type InferSchemaType } from 'mongoose';

export const EVENT_CATEGORIES = ['academic', 'social', 'sports', 'cultural', 'career', 'workshop', 'other'] as const;
export const EVENT_STATUSES = ['draft', 'published', 'cancelled', 'completed'] as const;

const agendaSchema = new Schema(
  { time: String, duration: String, title: String, location: String, description: String },
  { _id: false },
);
const speakerSchema = new Schema({ name: String, role: String, org: String, avatarUrl: String }, { _id: false });
const prerequisiteSchema = new Schema({ title: String, desc: String, icon: String }, { _id: false });

const eventSchema = new Schema(
  {
    /** Seed-only natural key (e.g. `evt-hackforge`); never serialized. */
    slug: { type: String, unique: true, sparse: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    shortDescription: String,
    category: { type: String, enum: EVENT_CATEGORIES, required: true },
    status: { type: String, enum: EVENT_STATUSES, default: 'published', required: true },
    coverImageUrl: String,
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    location: { type: String, required: true },
    isOnline: { type: Boolean, default: false },
    meetingUrl: String,
    /** `null` means unlimited; `0` is rejected because it would read as unlimited or as full. */
    maxCapacity: { type: Number, default: null, min: 1 },
    currentRegistrations: { type: Number, default: 0, min: 0 },
    waitlistCount: { type: Number, default: 0, min: 0 },
    /** Monotonic source of `waitlistPosition`; never decremented, so a position is never reused. */
    waitlistSeq: { type: Number, default: 0, min: 0 },
    waitlistEnabled: { type: Boolean, default: false },
    tags: { type: [String], default: [] },
    organizerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    organizerName: { type: String, required: true },
    clubId: { type: Schema.Types.ObjectId, ref: 'Club' },
    clubName: String,
    host: String,
    badge: String,
    agenda: [agendaSchema],
    speakers: [speakerSchema],
    perks: [String],
    prerequisites: [prerequisiteSchema],
    reminderSentAt: Date,
  },
  { timestamps: true },
);

eventSchema.set('toJSON', {
  transform: (_doc, ret: Record<string, unknown>) => {
    delete ret['slug'];
    return ret;
  },
});

eventSchema.index({ status: 1, startDate: 1 });
eventSchema.index({ clubId: 1 });
eventSchema.index({ organizerId: 1 });
eventSchema.index({ title: 'text', description: 'text', tags: 'text' });

export type EventAttrs = InferSchemaType<typeof eventSchema>;
export const Event = model('Event', eventSchema);
