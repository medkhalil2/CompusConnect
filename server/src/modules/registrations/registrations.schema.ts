import { z } from 'zod';

export const checkInSchema = z.object({ userId: z.string().regex(/^[0-9a-f]{24}$/i, 'Invalid user id') });
export type CheckInInput = z.infer<typeof checkInSchema>;
