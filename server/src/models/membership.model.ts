import '../db/plugins';
import { Schema, model, type InferSchemaType } from 'mongoose';

export const MEMBER_ROLES = ['member', 'officer', 'president'] as const;
export const MEMBERSHIP_STATUSES = ['pending', 'active', 'rejected'] as const;

const membershipSchema = new Schema({
  clubId: { type: Schema.Types.ObjectId, ref: 'Club', required: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  role: { type: String, enum: MEMBER_ROLES, default: 'member', required: true },
  status: { type: String, enum: MEMBERSHIP_STATUSES, default: 'pending', required: true },
  joinedAt: { type: Date, default: Date.now },
});

// Load-bearing: with no transactions, this is what makes a duplicate membership impossible.
membershipSchema.index({ clubId: 1, userId: 1 }, { unique: true });
membershipSchema.index({ clubId: 1, status: 1 });

export type MembershipAttrs = InferSchemaType<typeof membershipSchema>;
export const Membership = model('Membership', membershipSchema);
