import type { Request, RequestHandler } from 'express';
import * as service from './registrations.service';
import type { CheckInInput } from './registrations.schema';

/** The actor is always `req.user`, set by `requireAuth` from the token; no handler reads a user id to act as. */
const actor = (req: Request) => req.user!;
const eventId = (req: Request) => String(req.params['id']);

export const register: RequestHandler = async (req, res) => {
  const { registration } = await service.register(eventId(req), actor(req).id);
  res.status(201).json(await service.toDto(registration));
};

export const cancel: RequestHandler = async (req, res) => {
  await service.cancel(eventId(req), actor(req).id);
  res.status(204).end();
};

export const mine: RequestHandler = async (req, res) => {
  res.json(await service.listMine(actor(req).id));
};

export const listForEvent: RequestHandler = async (req, res) => {
  res.json(await service.listForEvent(eventId(req), actor(req)));
};

/** `userId` here names the attendee being checked in, never the actor; the actor must manage the event. */
export const checkIn: RequestHandler = async (req, res) => {
  res.json(await service.checkIn(eventId(req), (req.body as CheckInInput).userId, actor(req)));
};
