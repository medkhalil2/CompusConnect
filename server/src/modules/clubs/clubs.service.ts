import type { FilterQuery, Types } from 'mongoose';
import type { ClubDto, ClubMemberDto, MemberRole, MembershipDto, MembershipStatus, PaginatedDto } from '@contract';
import { ApiError } from '../../lib/api-error';
import { getClubRoles } from '../../middleware';
import { Club, Membership, User } from '../../models';
import { recordAuditAs } from '../audit/audit.service';
import { notify } from '../notifications/notifications.service';
import type { CreateClubInput, ListClubsQuery, UpdateClubInput } from './clubs.schema';

export interface Viewer {
  id: string;
  role: 'student' | 'faculty' | 'admin';
}

/** The stored shape of a club as read with `.lean()`; the DTO mapper picks fields from it explicitly. */
export interface ClubRecord {
  _id: Types.ObjectId;
  name: string;
  description: string;
  shortDescription?: string | null;
  logoUrl?: string | null;
  coverImageUrl?: string | null;
  category: string;
  tags?: string[];
  presidentId: Types.ObjectId;
  presidentName: string;
  memberCount: number;
  isPublic?: boolean | null;
  requiresApproval?: boolean | null;
  approvalStatus: ClubDto['approvalStatus'];
  rejectionReason?: string | null;
  createdBy: Types.ObjectId;
  code?: string | null;
  badge?: string | null;
  foundedYear?: number | null;
  facultySponsor?: string | null;
  meetingTime?: string | null;
  location?: string | null;
  researchFocusAreas?: { title?: string; desc?: string; icon?: string }[];
  publications?: { title?: string; badges?: string[]; desc?: string; linkText?: string; icon?: string }[];
  executiveBoard?: { name?: string; role?: string; yearMajor?: string; avatarUrl?: string }[];
  photos?: string[];
  socialLinks?: { website?: string | null; instagram?: string | null; linkedin?: string | null; discord?: string | null } | null;
  createdAt: Date;
  updatedAt: Date;
}

interface MembershipRecord {
  _id: Types.ObjectId;
  clubId: Types.ObjectId;
  userId: Types.ObjectId;
  role: MemberRole;
  status: MembershipDto['status'];
  joinedAt: Date;
}

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const OBJECT_ID = /^[0-9a-f]{24}$/i;
const DUPLICATE_KEY = 11000;

const notFound = () => ApiError.notFound('NOT_FOUND', 'Club not found');
const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), hi);

function parseId(id: string): string {
  if (!OBJECT_ID.test(id)) throw notFound();
  return id;
}

/** The viewer's own membership row for a club, in whatever status it is. */
interface ViewerMembership {
  role: MemberRole;
  status: MembershipStatus;
}

/** Picks fields one by one: spreading a lean document would leak `_id`, `__v` and the seed-only `slug`. */
function mapClub(c: ClubRecord, mine: ViewerMembership | undefined): ClubDto {
  const active = mine?.status === 'active';
  const links = c.socialLinks;
  return {
    id: String(c._id),
    name: c.name,
    description: c.description,
    ...(c.shortDescription != null && { shortDescription: c.shortDescription }),
    ...(c.logoUrl != null && { logoUrl: c.logoUrl }),
    ...(c.coverImageUrl != null && { coverImageUrl: c.coverImageUrl }),
    category: c.category,
    tags: c.tags ?? [],
    presidentId: String(c.presidentId),
    presidentName: c.presidentName,
    memberCount: c.memberCount,
    isPublic: c.isPublic ?? true,
    requiresApproval: c.requiresApproval ?? false,
    approvalStatus: c.approvalStatus,
    ...(c.rejectionReason != null && { rejectionReason: c.rejectionReason }),
    createdBy: String(c.createdBy),
    ...(c.code != null && { code: c.code }),
    ...(c.badge != null && { badge: c.badge }),
    ...(c.foundedYear != null && { foundedYear: c.foundedYear }),
    ...(c.facultySponsor != null && { facultySponsor: c.facultySponsor }),
    ...(c.meetingTime != null && { meetingTime: c.meetingTime }),
    ...(c.location != null && { location: c.location }),
    researchFocusAreas: (c.researchFocusAreas ?? []).map((f) => ({ title: f.title ?? '', desc: f.desc ?? '', icon: f.icon ?? '' })),
    publications: (c.publications ?? []).map((p) => ({
      title: p.title ?? '',
      badges: p.badges ?? [],
      desc: p.desc ?? '',
      linkText: p.linkText ?? '',
      icon: p.icon ?? '',
    })),
    executiveBoard: (c.executiveBoard ?? []).map((b) => ({
      name: b.name ?? '',
      role: b.role ?? '',
      yearMajor: b.yearMajor ?? '',
      avatarUrl: b.avatarUrl ?? '',
    })),
    photos: c.photos ?? [],
    ...(links != null && {
      socialLinks: {
        ...(links.website != null && { website: links.website }),
        ...(links.instagram != null && { instagram: links.instagram }),
        ...(links.linkedin != null && { linkedin: links.linkedin }),
        ...(links.discord != null && { discord: links.discord }),
      },
    }),
    isJoined: active,
    ...(active && { myRole: mine.role }),
    ...(mine && { myMembershipStatus: mine.status }),
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

/**
 * One query for the whole page: the viewer's memberships in these clubs, in any status, so `isJoined`,
 * `myRole` and `myMembershipStatus` are per requester and a pending request is known after a reload.
 */
export async function toClubDtos(clubs: ClubRecord[], viewer: Viewer): Promise<ClubDto[]> {
  if (clubs.length === 0) return [];
  const rows = await Membership.find({ userId: viewer.id, clubId: { $in: clubs.map((c) => c._id) } })
    .select('clubId role status')
    .lean<{ clubId: Types.ObjectId; role: MemberRole; status: MembershipStatus }[]>();
  const mine = new Map(rows.map((m) => [String(m.clubId), { role: m.role, status: m.status }]));
  return clubs.map((c) => mapClub(c, mine.get(String(c._id))));
}

export async function toClubDto(club: ClubRecord, viewer: Viewer): Promise<ClubDto> {
  return (await toClubDtos([club], viewer))[0]!;
}

function toMembershipDto(m: MembershipRecord): MembershipDto {
  return {
    id: String(m._id),
    clubId: String(m.clubId),
    userId: String(m.userId),
    role: m.role,
    status: m.status,
    joinedAt: m.joinedAt.toISOString(),
  };
}

/** Pending and rejected clubs are visible only to their creator and to admins. */
const visibleTo = (c: ClubRecord, viewer: Viewer) =>
  c.approvalStatus === 'approved' || viewer.role === 'admin' || String(c.createdBy) === viewer.id;

async function loadClub(id: string): Promise<ClubRecord> {
  const club = await Club.findById(parseId(id)).lean<ClubRecord>();
  if (!club) throw notFound();
  return club;
}

async function loadVisibleClub(id: string, viewer: Viewer): Promise<ClubRecord> {
  const club = await loadClub(id);
  if (!visibleTo(club, viewer)) throw notFound();
  return club;
}

export async function listClubs(filters: ListClubsQuery, viewer: Viewer): Promise<PaginatedDto<ClubDto>> {
  const and: FilterQuery<unknown>[] = [];
  if (viewer.role !== 'admin') and.push({ $or: [{ approvalStatus: 'approved' }, { createdBy: viewer.id }] });
  if (filters.category) and.push({ category: filters.category });
  if (filters.search) and.push({ $text: { $search: filters.search } });
  const query = and.length ? { $and: and } : {};

  const limit = clamp(filters.limit ?? DEFAULT_LIMIT, 1, MAX_LIMIT);
  const total = await Club.countDocuments(query);
  const totalPages = Math.ceil(total / limit);
  const page = clamp(filters.page ?? 1, 1, Math.max(1, totalPages));
  const rows = await Club.find(query)
    .sort({ name: 1, _id: 1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .lean<ClubRecord[]>();
  return { data: await toClubDtos(rows, viewer), total, page, limit, totalPages };
}

export async function getClub(id: string, viewer: Viewer): Promise<ClubDto> {
  return toClubDto(await loadVisibleClub(id, viewer), viewer);
}

export async function listMyClubs(viewer: Viewer): Promise<ClubDto[]> {
  const rows = await Membership.find({ userId: viewer.id, status: 'active' }).select('clubId').lean();
  const clubs = await Club.find({ _id: { $in: rows.map((m) => m.clubId) } }).sort({ name: 1 }).lean<ClubRecord[]>();
  return toClubDtos(clubs, viewer);
}

export async function createClub(input: CreateClubInput, viewer: Viewer): Promise<ClubDto> {
  const creator = await User.findById(viewer.id).select('firstName lastName').lean();
  if (!creator) throw ApiError.unauthorized('UNAUTHENTICATED');
  const isAdmin = viewer.role === 'admin';

  // An admin's club is approved at once, so it gets its president membership now (a student's gets it on
  // approval, in the admin routes). The counter starts at 1 before the row exists: claim first, then write.
  const doc = await Club.create({
    ...input,
    presidentId: viewer.id,
    presidentName: `${creator.firstName} ${creator.lastName}`,
    createdBy: viewer.id,
    approvalStatus: isAdmin ? 'approved' : 'pending',
    memberCount: isAdmin ? 1 : 0,
  });
  if (isAdmin) {
    try {
      await Membership.create({ clubId: doc._id, userId: viewer.id, role: 'president', status: 'active' });
    } catch (err) {
      await Club.deleteOne({ _id: doc._id });
      throw err;
    }
  }
  return toClubDto(doc.toObject() as ClubRecord, viewer);
}

/** Edit and delete: an active president or an admin; the creator also, while the club is not yet approved. */
async function assertCanManage(club: ClubRecord, viewer: Viewer): Promise<void> {
  if (viewer.role === 'admin') return;
  if (club.approvalStatus !== 'approved' && String(club.createdBy) === viewer.id) return;
  if ((await getClubRoles(viewer.id))[String(club._id)] === 'president') return;
  throw ApiError.forbidden('FORBIDDEN');
}

export async function updateClub(id: string, input: UpdateClubInput, viewer: Viewer): Promise<ClubDto> {
  const club = await loadVisibleClub(id, viewer);
  await assertCanManage(club, viewer);

  // Editing a rejected club is a resubmission: back to pending, reason cleared. An admin's edit is not.
  const resubmit = club.approvalStatus === 'rejected' && viewer.role !== 'admin';
  const update = { $set: { ...input, ...(resubmit && { approvalStatus: 'pending' }) }, ...(resubmit && { $unset: { rejectionReason: 1 } }) };
  const updated = await Club.findOneAndUpdate({ _id: club._id }, update, { new: true, runValidators: true }).lean<ClubRecord>();
  if (!updated) throw notFound();
  return toClubDto(updated, viewer);
}

export async function deleteClub(id: string, viewer: Viewer): Promise<void> {
  const club = await loadVisibleClub(id, viewer);
  await assertCanManage(club, viewer);
  const { deletedCount } = await Club.deleteOne({ _id: club._id });
  await Membership.deleteMany({ clubId: club._id });
  // An admin removing someone else's club is a governance action; only the request that deleted the row records it.
  if (viewer.role === 'admin' && deletedCount === 1) {
    await recordAuditAs(viewer.id, 'club.delete', { type: 'club', id: String(club._id) }, `Deleted club "${club.name}"`, 'governance');
  }
}

/**
 * `memberCount` moves only by a `$inc` tied to a membership entering or leaving `active`: *before* the row
 * says `active` on the way in and *after* the row is gone on the way out, so the counter is never below the
 * rows it counts and a failed write returns its claim.
 */
const adjustCount = (clubId: Types.ObjectId | string, by: 1 | -1) => Club.updateOne({ _id: clubId }, { $inc: { memberCount: by } });

export async function join(id: string, viewer: Viewer): Promise<MembershipDto> {
  const club = await loadClub(id);
  if (club.approvalStatus !== 'approved') throw notFound();
  const active = !club.requiresApproval;

  // matchedCount 0: the club was deleted after it was loaded; nothing was claimed, so nothing to return.
  if (active && (await adjustCount(club._id, 1)).matchedCount === 0) throw notFound();
  let m;
  try {
    m = await Membership.create({ clubId: club._id, userId: viewer.id, role: 'member', status: active ? 'active' : 'pending' });
  } catch (err) {
    if (active) await adjustCount(club._id, -1);
    if (typeof err === 'object' && err !== null && 'code' in err && err.code === DUPLICATE_KEY) throw ApiError.conflict('ALREADY_MEMBER', 'You already have a membership in this club');
    throw err;
  }
  // A delete landing between the load and the insert would otherwise orphan the row (deleteClub already swept memberships).
  if (!(await Club.exists({ _id: club._id }))) {
    await Membership.deleteOne({ _id: m._id });
    throw notFound();
  }
  return toMembershipDto(m.toObject() as MembershipRecord);
}

/** Re-reads after a lost race (the row changed status under us) before giving up. */
const LEAVE_ATTEMPTS = 3;

export async function leave(id: string, viewer: Viewer): Promise<void> {
  const club = await loadClub(id);
  for (let attempt = 0; attempt < LEAVE_ATTEMPTS; attempt++) {
    const m = await Membership.findOne({ clubId: club._id, userId: viewer.id }).lean<MembershipRecord>();
    if (!m) throw ApiError.notFound('NOT_A_MEMBER', 'You are not a member of this club');

    // Deleting the row is the claim: only the request that removes an active row lowers the counter.
    const removed = await Membership.findOneAndDelete({ _id: m._id, status: m.status }).lean<MembershipRecord>();
    if (!removed) continue; // the status moved (e.g. approved while we read it pending); look again

    if (removed.role === 'president' && removed.status === 'active') {
      // Re-count after deleting: of two presidents leaving at once, whichever counts zero puts its row back.
      // The counter was not lowered yet, so restoring the row leaves it consistent.
      if ((await Membership.countDocuments({ clubId: club._id, role: 'president', status: 'active' })) === 0) {
        try {
          await Membership.create(removed);
        } catch (err) {
          if (!(typeof err === 'object' && err !== null && 'code' in err && err.code === DUPLICATE_KEY)) throw err;
        }
        throw ApiError.conflict('SOLE_PRESIDENT', 'You are the only president of this club, and a club cannot be left without a president');
      }
    }
    if (removed.status === 'active') await adjustCount(club._id, -1);
    return;
  }
  throw ApiError.conflict('MEMBERSHIP_CHANGED', 'Your membership changed while leaving; try again');
}

/** Officers decide on people, not ids: each row carries the member's display name and no other user field. */
export async function listMembers(id: string, status: 'active' | 'pending'): Promise<ClubMemberDto[]> {
  const club = await loadClub(id);
  const rows = await Membership.find({ clubId: club._id, status }).sort({ joinedAt: 1, _id: 1 }).lean<MembershipRecord[]>();
  const users = await User.find({ _id: { $in: rows.map((m) => m.userId) } })
    .select('firstName lastName')
    .lean<{ _id: Types.ObjectId; firstName: string; lastName: string }[]>();
  const names = new Map(users.map((u) => [String(u._id), `${u.firstName} ${u.lastName}`]));
  // A row can outlive its user for a moment while an account deletion sweeps memberships.
  return rows.map((m) => ({ ...toMembershipDto(m), userName: names.get(String(m.userId)) ?? 'Deleted account' }));
}

export async function decideMember(id: string, membershipId: string, status: 'active' | 'rejected'): Promise<MembershipDto> {
  const club = await loadClub(id);
  if (!OBJECT_ID.test(membershipId)) throw ApiError.notFound('NOT_FOUND', 'Membership not found');
  const filter = { _id: membershipId, clubId: club._id, status: 'pending' };

  // Approval claims the seat in the counter first; if the row turns out not to be pending, the claim is returned.
  if (status === 'active') await adjustCount(club._id, 1);
  const m = await Membership.findOneAndUpdate(filter, { $set: { status } }, { new: true }).lean<MembershipRecord>();
  if (!m) {
    if (status === 'active') await adjustCount(club._id, -1);
    if (!(await Membership.exists({ _id: membershipId, clubId: club._id }))) throw ApiError.notFound('NOT_FOUND', 'Membership not found');
    throw ApiError.conflict('NOT_PENDING', 'This membership has already been decided');
  }
  await notify([String(m.userId)], {
    type: 'club_invitation',
    title: status === 'active' ? 'Membership approved' : 'Membership declined',
    message: status === 'active' ? `You are now a member of ${club.name}.` : `Your request to join ${club.name} was not approved.`,
    data: { clubId: String(club._id), status },
  });
  return toMembershipDto(m);
}
