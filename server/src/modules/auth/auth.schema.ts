import { z } from 'zod';

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
// bcrypt only reads the first 72 bytes, so longer passwords would silently weaken.
const password = z.string().min(8).max(72);
const name = z.string().trim().min(1).max(60);

// z.object strips unknown keys: a `role` in the body never reaches the service.
export const registerSchema = z.object({
  email,
  password,
  firstName: name,
  lastName: name,
  rememberMe: z.boolean().optional(),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(72),
  rememberMe: z.boolean().optional(),
});

export const profileSchema = z.object({
  firstName: name.optional(),
  lastName: name.optional(),
  avatarUrl: z.url().max(2048).optional(),
});

export const passwordSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: password,
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
export type PasswordInput = z.infer<typeof passwordSchema>;
