import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import type { HydratedDocument } from 'mongoose';
import type { MemberRole, UserDto } from '@contract';
import { ApiError } from '../../lib/api-error';
import { BCRYPT_COST } from '../../lib/password';
import { issueTokenPair, revokeAllForUser } from '../../lib/tokens';
import { getClubRoles } from '../../middleware/require-club-role';
import { Club, Membership, Notification, RefreshToken, Registration, User } from '../../models';
import { recordAudit } from '../audit/audit.service';
import { cancelActive } from '../registrations/registrations.service';
import type { LoginInput, PasswordInput, ProfileInput, RegisterInput } from './auth.schema';

type UserDoc = HydratedDocument<{
  email: string;
  firstName: string;
  lastName: string;
  role: 'student' | 'faculty' | 'admin';
  avatarUrl?: string | null;
  createdAt: Date;
  updatedAt: Date;
}>;

/** Picks DTO fields explicitly: spreading the document would leak `preferences` and `passwordHash`. */
export function toUserDto(user: UserDoc): UserDto {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    ...(user.avatarUrl ? { avatarUrl: user.avatarUrl } : {}),
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

// Built once on first use so an unknown email costs one bcrypt comparison, like a real account.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= bcrypt.hash(randomBytes(16).toString('hex'), BCRYPT_COST));

export async function register(input: RegisterInput) {
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);
  let user;
  try {
    // `role` is never read from the request: self-registration always creates a student.
    user = await User.create({
      email: input.email,
      passwordHash,
      firstName: input.firstName,
      lastName: input.lastName,
      role: 'student',
    });
  } catch (err) {
    if ((err as { code?: unknown }).code === 11000) throw ApiError.conflict('EMAIL_TAKEN', 'An account with this email already exists');
    throw err;
  }
  const pair = await issueTokenPair(user, undefined, input.rememberMe ?? false);
  return { user, pair, clubRoles: {} as Record<string, MemberRole> };
}

export async function login(input: LoginInput) {
  const user = await User.findOne({ email: input.email }).select('+passwordHash');
  const ok = await bcrypt.compare(input.password, user?.passwordHash ?? (await getDummyHash()));
  if (!user || !ok) throw ApiError.unauthorized('INVALID_CREDENTIALS', 'Invalid email or password');
  const pair = await issueTokenPair(user, undefined, input.rememberMe ?? false);
  return { user, pair, clubRoles: await getClubRoles(user.id) };
}

export async function getMe(userId: string) {
  const user = await User.findById(userId);
  if (!user) throw ApiError.unauthorized('UNAUTHENTICATED');
  return { user, clubRoles: await getClubRoles(userId) };
}

export async function updateProfile(userId: string, input: ProfileInput) {
  const user = await User.findByIdAndUpdate(userId, { $set: input }, { new: true, runValidators: true });
  if (!user) throw ApiError.unauthorized('UNAUTHENTICATED');
  return { user, clubRoles: await getClubRoles(userId) };
}

export async function changePassword(userId: string, input: PasswordInput): Promise<void> {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw ApiError.unauthorized('UNAUTHENTICATED');
  // 400, not 401: the session is fine, and a 401 would make the client's interceptor sign the user out.
  if (!(await bcrypt.compare(input.currentPassword, user.passwordHash))) {
    throw ApiError.badRequest('INVALID_CURRENT_PASSWORD', 'Current password is incorrect');
  }
  user.passwordHash = await bcrypt.hash(input.newPassword, BCRYPT_COST);
  await user.save();
  await revokeAllForUser(userId);
}

/**
 * No transactions, so the writes are ordered to fail safe: the sole-president check precedes every
 * write; registrations go through the same `cancelActive` as a user-initiated cancel, so seats are
 * released and waitlisters promoted by one implementation; the user row goes last so a retry can
 * finish the job, and the `iam` audit entry follows only the request that actually removed it.
 */
export async function deleteAccount(userId: string): Promise<void> {
  // Read before anything is deleted: the audit entry written at the end must still name the account.
  const self = await User.findById(userId).select('email firstName lastName').lean();
  const presidentships = await Membership.find({ userId, role: 'president', status: 'active' }).select('clubId').lean();
  const clubIds = new Set(presidentships.map((m) => String(m.clubId)));
  for (const c of await Club.find({ presidentId: userId }).select('_id').lean()) clubIds.add(String(c._id));

  const successors = new Map<string, string>(); // clubId -> another active president
  const sole: string[] = [];
  for (const clubId of clubIds) {
    const other = await Membership.findOne({ clubId, role: 'president', status: 'active', userId: { $ne: userId } })
      .select('userId')
      .lean();
    if (other) successors.set(clubId, String(other.userId));
    else sole.push(clubId);
  }
  if (sole.length > 0) {
    const names = (await Club.find({ _id: { $in: sole } }).select('name').lean()).map((c) => c.name);
    throw ApiError.conflict(
      'SOLE_PRESIDENT',
      // No route can hand a presidency over, so deleting the club is the only way forward to offer.
      `You are the only president of: ${names.join(', ')}. Delete ${names.length === 1 ? 'that club' : 'those clubs'} before deleting your account.`,
    );
  }

  const regs = await Registration.find({ userId, status: { $in: ['confirmed', 'waitlisted'] } }).select('eventId').lean();
  for (const reg of regs) await cancelActive(reg.eventId, userId);

  for (const [clubId, successorId] of successors) {
    const heir = await User.findById(successorId).select('firstName lastName').lean();
    if (heir) {
      await Club.updateOne(
        { _id: clubId, presidentId: userId },
        { presidentId: successorId, presidentName: `${heir.firstName} ${heir.lastName}` },
      );
    }
  }

  // One row per delete, and the counter follows the status the row had when it was removed, as `leave` does: a
  // request approved after an earlier read would otherwise be deleted as active without lowering memberCount.
  for (;;) {
    const m = await Membership.findOneAndDelete({ userId }).select('clubId status').lean();
    if (!m) break;
    if (m.status === 'active') await Club.updateOne({ _id: m.clubId, memberCount: { $gt: 0 } }, { $inc: { memberCount: -1 } });
  }

  await RefreshToken.deleteMany({ userId });
  await Notification.deleteMany({ userId });
  const removed = await User.deleteOne({ _id: userId });
  // `recordAuditAs` would look the actor up in the row just deleted, so the name read first is passed instead.
  if (removed.deletedCount === 1 && self) {
    await recordAudit(
      { id: userId, name: `${self.firstName} ${self.lastName}` },
      'user.delete',
      { type: 'user', id: userId },
      `Deleted own account ${self.email}`,
      'iam',
    );
  }
}
