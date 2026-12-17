import type { ErrorRequestHandler } from 'express';
import { Error as MongooseError } from 'mongoose';
import type { ApiErrorDto } from '@contract';
import { ApiError } from '../lib/api-error';

function isDuplicateKey(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: unknown }).code === 11000;
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  let status = 500;
  let body: ApiErrorDto = { code: 'INTERNAL_ERROR', message: 'Internal server error' };

  if (err instanceof ApiError) {
    status = err.status;
    body = { code: err.code, message: err.message, ...(err.details !== undefined && { details: err.details }) };
  } else if (err instanceof MongooseError.CastError) {
    status = 404;
    body = { code: 'NOT_FOUND', message: 'Resource not found' };
  } else if (isDuplicateKey(err)) {
    status = 409;
    body = { code: 'CONFLICT', message: 'Resource already exists' };
  } else if (err instanceof SyntaxError && (err as { status?: number }).status === 400) {
    status = 400;
    body = { code: 'BAD_REQUEST', message: 'Malformed JSON body' };
  }

  if (status >= 500) {
    console.error(err);
  }
  res.status(status).json(body);
};
