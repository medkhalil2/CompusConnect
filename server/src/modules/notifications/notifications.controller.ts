import type { Request, RequestHandler } from 'express';
import * as service from './notifications.service';
import type { ListNotificationsQuery, UpdatePreferencesInput } from './notifications.schema';

/** `requireAuth` runs first on every route; the owner is always the token's user, never a request argument. */
const owner = (req: Request): string => req.user!.id;

export const list: RequestHandler = async (req, res) => {
  res.json(await service.listNotifications(owner(req), req.query as ListNotificationsQuery));
};

export const unread: RequestHandler = async (req, res) => {
  res.json({ count: await service.unreadCount(owner(req)) });
};

export const markRead: RequestHandler = async (req, res) => {
  res.json(await service.markRead(owner(req), String(req.params['id'])));
};

export const markAllRead: RequestHandler = async (req, res) => {
  res.json({ updated: await service.markAllRead(owner(req)) });
};

export const remove: RequestHandler = async (req, res) => {
  await service.removeNotification(owner(req), String(req.params['id']));
  res.status(204).end();
};

export const getPreferences: RequestHandler = async (req, res) => {
  res.json(await service.getPreferences(owner(req)));
};

export const updatePreferences: RequestHandler = async (req, res) => {
  res.json(await service.updatePreferences(owner(req), req.body as UpdatePreferencesInput));
};
