import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';
import { ApiError } from '../lib/api-error';

interface Schemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

const PARTS = ['body', 'query', 'params'] as const;

export function validate(schemas: Schemas): RequestHandler {
  return (req, _res, next) => {
    for (const part of PARTS) {
      const schema = schemas[part];
      if (!schema) continue;
      const result = schema.safeParse(req[part]);
      if (!result.success) {
        const details = result.error.issues.map((i) => ({
          path: [part, ...i.path].join('.'),
          message: i.message,
        }));
        next(ApiError.badRequest('VALIDATION_ERROR', 'Request validation failed', details));
        return;
      }
      // Express 5 makes req.query a getter; redefine so the parsed value sticks.
      Object.defineProperty(req, part, { value: result.data, writable: true, configurable: true, enumerable: true });
    }
    next();
  };
}
