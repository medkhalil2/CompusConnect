import { z } from 'zod';

const text = (max: number) => z.string().trim().min(1).max(max);

const focusArea = z.object({ title: text(200), desc: z.string().max(2000), icon: z.string().max(100) });
const publication = z.object({
  title: text(200),
  badges: z.array(z.string().max(50)).max(20),
  desc: z.string().max(2000),
  linkText: z.string().max(200),
  icon: z.string().max(100),
});
const boardMember = z.object({ name: text(120), role: z.string().max(120), yearMajor: z.string().max(120), avatarUrl: z.string().max(2048) });
const socialLinks = z.object({
  website: z.string().max(2048).optional(),
  instagram: z.string().max(2048).optional(),
  linkedin: z.string().max(2048).optional(),
  discord: z.string().max(2048).optional(),
});

const fields = {
  name: text(120),
  description: text(10000),
  shortDescription: z.string().trim().max(300),
  logoUrl: z.string().max(2048),
  coverImageUrl: z.string().max(2048),
  category: text(60),
  tags: z.array(z.string().trim().min(1).max(50)).max(30),
  isPublic: z.boolean(),
  requiresApproval: z.boolean(),
  code: z.string().max(50),
  badge: z.string().max(100),
  foundedYear: z.number().int().min(1800).max(3000),
  facultySponsor: z.string().max(200),
  meetingTime: z.string().max(200),
  location: z.string().max(300),
  researchFocusAreas: z.array(focusArea).max(50),
  publications: z.array(publication).max(50),
  executiveBoard: z.array(boardMember).max(50),
  photos: z.array(z.string().max(2048)).max(50),
  socialLinks,
};

// z.object strips unknown keys: approvalStatus, memberCount, presidentId and slug in a body never reach the service.
export const createClubSchema = z.object(fields).partial().required({ name: true, description: true, category: true });
export const updateClubSchema = z.object(fields).partial();

export const listClubsQuerySchema = z.object({
  category: z.string().trim().max(60).optional(),
  search: z.string().trim().max(200).optional(),
  // Out-of-range values are clamped by the service, not rejected.
  page: z.coerce.number().int().optional(),
  limit: z.coerce.number().int().optional(),
});

export const updateMemberSchema = z.object({ status: z.enum(['active', 'rejected']) });

export type CreateClubInput = z.infer<typeof createClubSchema>;
export type UpdateClubInput = z.infer<typeof updateClubSchema>;
export type ListClubsQuery = z.infer<typeof listClubsQuerySchema>;
export type UpdateMemberInput = z.infer<typeof updateMemberSchema>;
