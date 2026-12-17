import '../db/plugins';
import { Schema, model, type InferSchemaType } from 'mongoose';

export const REGISTRATION_STATUSES = ['confirmed', 'waitlisted', 'cancelled'] as const;

const registrationSchema = new Schema({
  eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: REGISTRATION_STATUSES, default: 'confirmed', required: true },
  waitlistPosition: { type: Number, min: 1 },
  ticketCode: { type: String, required: true },
  registeredAt: { type: Date, default: Date.now },
  checkedInAt: Date,
});

// Load-bearing: with no transactions, this is what makes a duplicate registration impossible.
registrationSchema.index({ eventId: 1, userId: 1 }, { unique: true });
registrationSchema.index({ eventId: 1, status: 1, waitlistPosition: 1 });

export type RegistrationAttrs = InferSchemaType<typeof registrationSchema>;
export const Registration = model('Registration', registrationSchema);
