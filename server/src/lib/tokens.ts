import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { Types } from 'mongoose';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { ApiError } from './api-error';
import { RefreshToken, User } from '../models';
import type { UserRole } from '@contract';

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

type StoredRole = Exclude<UserRole, 'club_admin'>;
interface TokenSubject {
  _id: Types.ObjectId;
  role: StoredRole;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  family: string;
  rememberMe: boolean;
}

export const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');

export function signAccessToken(user: TokenSubject): string {
  return jwt.sign({ sub: String(user._id), role: user.role, jti: randomUUID() }, env.JWT_ACCESS_SECRET, {
    algorithm: 'HS256',
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
  });
}

export function verifyAccessToken(token: string): { sub: string; role: StoredRole; jti: string } {
  try {
    const p = jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
    if (typeof p === 'string' || typeof p.sub !== 'string' || typeof p['role'] !== 'string' || typeof p['jti'] !== 'string') {
      throw new Error('malformed claims');
    }
    return { sub: p.sub, role: p['role'] as StoredRole, jti: p['jti'] };
  } catch {
    throw ApiError.unauthorized('INVALID_TOKEN', 'Invalid or expired access token');
  }
}

/** Issues an access token and a fresh opaque refresh token; only the refresh token's SHA-256 is stored. */
export async function issueTokenPair(user: TokenSubject, family: string = randomUUID(), rememberMe = false): Promise<TokenPair> {
  const refreshToken = randomBytes(32).toString('base64url');
  await RefreshToken.create({
    userId: user._id,
    tokenHash: sha256(refreshToken),
    family,
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
    rememberMe,
  });
  return { accessToken: signAccessToken(user), refreshToken, family, rememberMe };
}

export function revokeFamily(family: string): Promise<unknown> {
  return RefreshToken.updateMany({ family, revokedAt: { $exists: false } }, { revokedAt: new Date() });
}

export function revokeAllForUser(userId: string): Promise<unknown> {
  return RefreshToken.updateMany({ userId, revokedAt: { $exists: false } }, { revokedAt: new Date() });
}

/**
 * Single-use rotation. The revoke is one atomic findOneAndUpdate, so two concurrent presentations
 * of the same token cannot both win; the loser sees a revoked row and is treated as reuse.
 */
export async function rotateRefreshToken(raw: string) {
  const tokenHash = sha256(raw);
  const row = await RefreshToken.findOneAndUpdate(
    { tokenHash, revokedAt: { $exists: false }, expiresAt: { $gt: new Date() } },
    { revokedAt: new Date() },
  );
  if (!row) {
    const known = await RefreshToken.findOne({ tokenHash }).lean();
    if (known?.revokedAt) {
      await revokeFamily(known.family);
      throw ApiError.unauthorized('TOKEN_REUSED', 'Refresh token was already used; please sign in again');
    }
    throw ApiError.unauthorized('INVALID_REFRESH_TOKEN', 'Invalid or expired refresh token');
  }
  const user = await User.findById(row.userId);
  if (!user) {
    await revokeFamily(row.family);
    throw ApiError.unauthorized('INVALID_REFRESH_TOKEN', 'Invalid or expired refresh token');
  }
  const pair = await issueTokenPair(user, row.family, row.rememberMe);
  return { user, accessToken: pair.accessToken, refreshToken: pair.refreshToken, rememberMe: pair.rememberMe };
}
