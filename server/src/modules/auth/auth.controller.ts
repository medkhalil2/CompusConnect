import type { CookieOptions, Request, RequestHandler, Response } from 'express';
import type { AuthResponseDto, MeDto } from '@contract';
import { env } from '../../config/env';
import { ApiError } from '../../lib/api-error';
import { ACCESS_TOKEN_TTL_SECONDS, REFRESH_TOKEN_TTL_MS, rotateRefreshToken, revokeFamily, sha256 } from '../../lib/tokens';
import { getClubRoles } from '../../middleware/require-club-role';
import { RefreshToken } from '../../models';
import * as service from './auth.service';
import { toUserDto } from './auth.service';

const COOKIE = 'refreshToken';
const baseCookie = (): CookieOptions => ({
  httpOnly: true,
  sameSite: 'lax',
  path: '/api/auth',
  secure: env.NODE_ENV === 'production',
});

function setRefreshCookie(res: Response, token: string, rememberMe: boolean): void {
  // No maxAge for rememberMe=false: a session cookie that dies with the browser.
  res.cookie(COOKIE, token, rememberMe ? { ...baseCookie(), maxAge: REFRESH_TOKEN_TTL_MS } : baseCookie());
}

type Issued = Awaited<ReturnType<typeof service.login>>;
function authBody({ user, pair, clubRoles }: Issued): AuthResponseDto {
  return { user: toUserDto(user), accessToken: pair.accessToken, expiresIn: ACCESS_TOKEN_TTL_SECONDS, clubRoles };
}

export const register: RequestHandler = async (req, res) => {
  const result = await service.register(req.body);
  setRefreshCookie(res, result.pair.refreshToken, result.pair.rememberMe);
  res.status(201).json(authBody(result));
};

export const login: RequestHandler = async (req, res) => {
  const result = await service.login(req.body);
  setRefreshCookie(res, result.pair.refreshToken, result.pair.rememberMe);
  res.json(authBody(result));
};

export const refresh: RequestHandler = async (req: Request, res) => {
  const raw: unknown = req.cookies?.[COOKIE];
  if (typeof raw !== 'string' || raw === '') throw ApiError.unauthorized('INVALID_REFRESH_TOKEN', 'No refresh token');
  const { user, accessToken, refreshToken, rememberMe } = await rotateRefreshToken(raw);
  setRefreshCookie(res, refreshToken, rememberMe);
  const body: AuthResponseDto = {
    user: toUserDto(user),
    accessToken,
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    clubRoles: await getClubRoles(user.id),
  };
  res.json(body);
};

export const logout: RequestHandler = async (req, res) => {
  const raw: unknown = req.cookies?.[COOKIE];
  if (typeof raw === 'string' && raw !== '') {
    const row = await RefreshToken.findOne({ tokenHash: sha256(raw) }).select('family').lean();
    if (row) await revokeFamily(row.family);
  }
  res.clearCookie(COOKIE, baseCookie());
  res.status(204).end();
};

const meBody = ({ user, clubRoles }: Awaited<ReturnType<typeof service.getMe>>): MeDto => ({ user: toUserDto(user), clubRoles });

export const me: RequestHandler = async (req, res) => {
  res.json(meBody(await service.getMe(req.user!.id)));
};

export const updateProfile: RequestHandler = async (req, res) => {
  res.json(meBody(await service.updateProfile(req.user!.id, req.body)));
};

export const changePassword: RequestHandler = async (req, res) => {
  await service.changePassword(req.user!.id, req.body);
  res.clearCookie(COOKIE, baseCookie());
  res.status(204).end();
};

export const deleteAccount: RequestHandler = async (req, res) => {
  await service.deleteAccount(req.user!.id);
  res.clearCookie(COOKIE, baseCookie());
  res.status(204).end();
};
