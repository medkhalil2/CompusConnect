import type { Request, RequestHandler } from 'express';
import * as service from './clubs.service';
import type { CreateClubInput, ListClubsQuery, UpdateClubInput, UpdateMemberInput } from './clubs.schema';

/** `requireAuth` runs first on every route, so identity is always the token's, never a request argument. */
const viewer = (req: Request): service.Viewer => req.user!;
const idParam = (req: Request): string => String(req.params['id']);

export const list: RequestHandler = async (req, res) => {
  res.json(await service.listClubs(req.query as ListClubsQuery, viewer(req)));
};

export const mine: RequestHandler = async (req, res) => {
  res.json(await service.listMyClubs(viewer(req)));
};

export const get: RequestHandler = async (req, res) => {
  res.json(await service.getClub(idParam(req), viewer(req)));
};

export const create: RequestHandler = async (req, res) => {
  res.status(201).json(await service.createClub(req.body as CreateClubInput, viewer(req)));
};

export const update: RequestHandler = async (req, res) => {
  res.json(await service.updateClub(idParam(req), req.body as UpdateClubInput, viewer(req)));
};

export const remove: RequestHandler = async (req, res) => {
  await service.deleteClub(idParam(req), viewer(req));
  res.status(204).end();
};

export const join: RequestHandler = async (req, res) => {
  res.status(201).json(await service.join(idParam(req), viewer(req)));
};

export const leave: RequestHandler = async (req, res) => {
  await service.leave(idParam(req), viewer(req));
  res.status(204).end();
};

export const members: RequestHandler = async (req, res) => {
  res.json(await service.listMembers(idParam(req), 'active'));
};

export const pending: RequestHandler = async (req, res) => {
  res.json(await service.listMembers(idParam(req), 'pending'));
};

export const decide: RequestHandler = async (req, res) => {
  res.json(await service.decideMember(idParam(req), String(req.params['membershipId']), (req.body as UpdateMemberInput).status));
};
