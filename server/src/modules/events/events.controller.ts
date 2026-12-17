import type { Request, RequestHandler } from 'express';
import * as service from './events.service';
import type { CreateEventInput, ListEventsQuery, UpdateEventInput } from './events.schema';

/** `requireAuth` runs first on every route, so identity is always the token's, never a request argument. */
const viewer = (req: Request): service.Viewer => req.user!;
const idParam = (req: Request): string => String(req.params['id']);

export const list: RequestHandler = async (req, res) => {
  res.json(await service.listEvents(req.query as ListEventsQuery, viewer(req)));
};

export const mine: RequestHandler = async (req, res) => {
  res.json(await service.listEvents(req.query as ListEventsQuery, viewer(req), { mine: true }));
};

export const listForClub: RequestHandler = async (req, res) => {
  res.json(await service.listClubEvents(String(req.params['clubId']), req.query as ListEventsQuery, viewer(req)));
};

export const get: RequestHandler = async (req, res) => {
  res.json(await service.getEvent(idParam(req), viewer(req)));
};

export const create: RequestHandler = async (req, res) => {
  res.status(201).json(await service.createEvent(req.body as CreateEventInput, viewer(req)));
};

export const update: RequestHandler = async (req, res) => {
  res.json(await service.updateEvent(idParam(req), req.body as UpdateEventInput, viewer(req)));
};

export const remove: RequestHandler = async (req, res) => {
  await service.deleteEvent(idParam(req), viewer(req));
  res.status(204).end();
};
