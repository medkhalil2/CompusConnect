import express from 'express';
import mongoose from 'mongoose';
import request from 'supertest';
import { z } from 'zod';
import { ApiError } from '../src/lib/api-error';
import { errorHandler } from '../src/middleware/error-handler';
import { validate } from '../src/middleware/validate';
import { testApp } from './helpers/app';
import { withDb } from './helpers/db';

/** An app with throwing routes, using the real error handler. */
function appWith(setup: (app: express.Express) => void) {
  const app = express();
  app.use(express.json());
  setup(app);
  app.use(errorHandler);
  return request(app);
}

// Compiled at module load, before any connectDb() call, like real model files.
const Doc = mongoose.model('JsonThing', new mongoose.Schema({ name: String }));
const Secret = mongoose.model(
  'SecretThing',
  new mongoose.Schema(
    { name: String, secret: String },
    { toJSON: { transform: (_d, ret) => { delete ret['secret']; return ret; } } },
  ),
);

describe('app', () => {
  withDb();

  it('GET /api/health returns 200 with { status: "ok", db: "connected" }', async () => {
    const res = await testApp().get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', db: 'connected' });
  });

  it('GET /api/does-not-exist returns 404 with code "NOT_FOUND"', async () => {
    const res = await testApp().get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('NOT_FOUND');
  });

  it('maps a thrown ApiError to its status and { code, message }', async () => {
    const res = await appWith((a) =>
      a.get('/x', () => {
        throw ApiError.forbidden('NOT_YOURS', 'Not yours');
      }),
    ).get('/x');
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ code: 'NOT_YOURS', message: 'Not yours' });
  });

  it('maps a rejected async handler the same way (Express 5 propagation)', async () => {
    const res = await appWith((a) =>
      a.get('/x', async () => {
        throw ApiError.conflict('TAKEN', 'Taken');
      }),
    ).get('/x');
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('TAKEN');
  });

  it('maps a Mongoose CastError to 404 NOT_FOUND, not 500', async () => {
    const Thing = mongoose.model('CastThing', new mongoose.Schema({ name: String }));
    const res = await appWith((a) =>
      a.get('/things/:id', async (req, res) => {
        res.json(await Thing.findById(req.params['id']));
      }),
    ).get('/things/not-an-object-id');
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('NOT_FOUND');
  });

  it('maps a Mongo duplicate-key error (11000) to 409 CONFLICT', async () => {
    const Unique = mongoose.model('DupThing', new mongoose.Schema({ email: { type: String, unique: true } }));
    await Unique.init();
    await Unique.create({ email: 'a@b.c' });
    const res = await appWith((a) =>
      a.post('/dup', async (_req, res) => {
        res.status(201).json(await Unique.create({ email: 'a@b.c' }));
      }),
    ).post('/dup');
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('CONFLICT');
  });

  it('returns 400 VALIDATION_ERROR with a details array when a zod schema rejects the body', async () => {
    const res = await appWith((a) =>
      a.post('/v', validate({ body: z.object({ email: z.string().email() }) }), (_req, res) => {
        res.json({});
      }),
    )
      .post('/v')
      .send({ email: 'nope' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.details).toEqual([expect.objectContaining({ path: 'body.email' })]);
  });

  it('replaces req.body, req.query and req.params with parsed values', async () => {
    const res = await appWith((a) =>
      a.get(
        '/n/:n',
        validate({ params: z.object({ n: z.coerce.number() }), query: z.object({ page: z.coerce.number().default(1) }) }),
        (req, res) => {
          res.json({ n: req.params['n'], page: req.query['page'] });
        },
      ),
    ).get('/n/7');
    expect(res.body).toEqual({ n: 7, page: 1 });
  });

  it('serializes a model compiled before connectDb with id and without _id/__v', async () => {
    const json = (await Doc.create({ name: 'x' })).toJSON() as Record<string, unknown>;
    expect(typeof json['id']).toBe('string');
    expect(json).not.toHaveProperty('_id');
    expect(json).not.toHaveProperty('__v');
  });

  it('composes a schema-level toJSON transform instead of replacing it', () => {
    const json = new Secret({ name: 'x', secret: 's' }).toJSON() as Record<string, unknown>;
    expect(typeof json['id']).toBe('string');
    expect(json).not.toHaveProperty('_id');
    expect(json).not.toHaveProperty('secret');
  });

  describe('in production', () => {
    const original = process.env['NODE_ENV'];
    beforeAll(() => {
      process.env['NODE_ENV'] = 'production';
    });
    afterAll(() => {
      process.env['NODE_ENV'] = original;
    });

    it('never includes a stack trace in the response body when NODE_ENV is production', async () => {
      const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
      const res = await appWith((a) =>
        a.get('/boom', () => {
          throw new Error('secret internals');
        }),
      ).get('/boom');
      spy.mockRestore();
      expect(res.status).toBe(500);
      expect(res.body).toEqual({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
      expect(res.text).not.toMatch(/secret internals|\bat .*\.ts/);
    });
  });
});
