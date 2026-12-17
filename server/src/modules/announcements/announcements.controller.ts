import type { Request, RequestHandler } from 'express';
import * as service from './announcements.service';
import type { CreateAnnouncementInput, ListAnnouncementsQuery, UpdateAnnouncementInput } from './announcements.schema';

/** `requireAuth` runs first on every route, so identity is always the token's, never a request argument. */
const viewer = (req: Request): service.Viewer => req.user!;
const idParam = (req: Request): string => String(req.params['id']);

export const list: RequestHandler = async (req, res) => {
  res.json(await service.listAnnouncements(req.query as ListAnnouncementsQuery, viewer(req)));
};

export const listForClub: RequestHandler = async (req, res) => {
  res.json(await service.listClubAnnouncements(String(req.params['clubId']), req.query as ListAnnouncementsQuery, viewer(req)));
};

export const get: RequestHandler = async (req, res) => {
  res.json(await service.getAnnouncement(idParam(req), viewer(req)));
};

export const create: RequestHandler = async (req, res) => {
  res.status(201).json(await service.createAnnouncement(req.body as CreateAnnouncementInput, viewer(req)));
};

export const update: RequestHandler = async (req, res) => {
  res.json(await service.updateAnnouncement(idParam(req), req.body as UpdateAnnouncementInput, viewer(req)));
};

export const remove: RequestHandler = async (req, res) => {
  await service.deleteAnnouncement(idParam(req), viewer(req));
  res.status(204).end();
};
