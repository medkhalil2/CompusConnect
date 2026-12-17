import '../db/plugins';
import { Schema, model, type InferSchemaType } from 'mongoose';

export const STORED_ROLES = ['student', 'faculty', 'admin'] as const;

const preferencesSchema = new Schema(
  {
    emailAll: { type: Boolean, default: true },
    emailEventReminders: { type: Boolean, default: true },
    emailClubAnnouncements: { type: Boolean, default: true },
    emailWaitlist: { type: Boolean, default: true },
    emailDigest: { type: Boolean, default: false },
    pushEnabled: { type: Boolean, default: false },
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    // `club_admin` is derived from memberships and is never stored.
    role: { type: String, enum: STORED_ROLES, default: 'student', required: true },
    avatarUrl: String,
    preferences: { type: preferencesSchema, default: () => ({}) },
  },
  { timestamps: true },
);

userSchema.set('toJSON', {
  transform: (_doc, ret: Record<string, unknown>) => {
    delete ret['passwordHash'];
    return ret;
  },
});

export type UserAttrs = InferSchemaType<typeof userSchema>;
export const User = model('User', userSchema);
