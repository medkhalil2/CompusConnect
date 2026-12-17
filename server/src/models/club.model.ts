import '../db/plugins';
import { Schema, model, type InferSchemaType } from 'mongoose';

export const APPROVAL_STATUSES = ['pending', 'approved', 'rejected'] as const;

const focusAreaSchema = new Schema({ title: String, desc: String, icon: String }, { _id: false });
const publicationSchema = new Schema(
  { title: String, badges: [String], desc: String, linkText: String, icon: String },
  { _id: false },
);
const boardMemberSchema = new Schema({ name: String, role: String, yearMajor: String, avatarUrl: String }, { _id: false });
const socialLinksSchema = new Schema(
  { website: String, instagram: String, linkedin: String, discord: String },
  { _id: false },
);

const clubSchema = new Schema(
  {
    /** Seed-only natural key (e.g. `club-aiml`); never serialized. */
    slug: { type: String, unique: true, sparse: true },
    name: { type: String, required: true, unique: true, trim: true },
    description: { type: String, required: true },
    shortDescription: String,
    logoUrl: String,
    coverImageUrl: String,
    category: { type: String, required: true },
    tags: { type: [String], default: [] },
    presidentId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    presidentName: { type: String, required: true },
    memberCount: { type: Number, default: 0, min: 0 },
    isPublic: { type: Boolean, default: true },
    requiresApproval: { type: Boolean, default: false },
    approvalStatus: { type: String, enum: APPROVAL_STATUSES, default: 'pending', required: true },
    rejectionReason: String,
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    code: String,
    badge: String,
    foundedYear: Number,
    facultySponsor: String,
    meetingTime: String,
    location: String,
    researchFocusAreas: [focusAreaSchema],
    publications: [publicationSchema],
    executiveBoard: [boardMemberSchema],
    photos: [String],
    socialLinks: socialLinksSchema,
  },
  { timestamps: true },
);

clubSchema.set('toJSON', {
  transform: (_doc, ret: Record<string, unknown>) => {
    delete ret['slug'];
    return ret;
  },
});

clubSchema.index({ category: 1 });
clubSchema.index({ name: 'text', description: 'text', tags: 'text' });

export type ClubAttrs = InferSchemaType<typeof clubSchema>;
export const Club = model('Club', clubSchema);
