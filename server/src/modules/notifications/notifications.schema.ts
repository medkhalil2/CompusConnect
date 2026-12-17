import { z } from 'zod';

export const listNotificationsQuerySchema = z.object({
  page: z.coerce.number().int().optional(),
  limit: z.coerce.number().int().optional(),
});
export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;

// z.object strips unknown keys, so nothing but the six Settings toggles can reach the user row.
export const updatePreferencesSchema = z
  .object({
    emailAll: z.boolean(),
    emailEventReminders: z.boolean(),
    emailClubAnnouncements: z.boolean(),
    emailWaitlist: z.boolean(),
    emailDigest: z.boolean(),
    pushEnabled: z.boolean(),
  })
  .partial();
export type UpdatePreferencesInput = z.infer<typeof updatePreferencesSchema>;
