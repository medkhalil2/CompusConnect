import { STATUS_CODES } from 'node:http';
import type { ErrorRequestHandler } from 'express';
import { Error as MongooseError } from 'mongoose';
import type { ApiErrorDto } from '@contract';
import { ApiError } from '../lib/api-error';

function isDuplicateKey(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: unknown }).code === 11000;
}

/** The 4xx a library error carries (body-parser's 413, 415...), read the way http-errors sets it; otherwise undefined. */
function clientErrorStatus(err: unknown): number | undefined {
  if (typeof err !== 'object' || err === null) return undefined;
  const s = ('status' in err ? err.status : undefined) ?? ('statusCode' in err ? err.statusCode : undefined);
  return typeof s === 'number' && Number.isInteger(s) && s >= 400 && s < 500 ? s : undefined;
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
  } else if (err instanceof MongooseError.ValidationError) {
    status = 400;
    const details = Object.values(err.errors).map((e) => ({ path: e.path, message: e.message }));
    body = { code: 'VALIDATION_ERROR', message: 'Request validation failed', details };
  } else {
    const clientStatus = clientErrorStatus(err);
    if (clientStatus !== undefined) {
      // The library's own message may describe internals, so only the standard reason phrase goes out.
      const reason = STATUS_CODES[clientStatus] ?? 'Client Error';
      status = clientStatus;
      body = { code: reason.toUpperCase().replace(/[^A-Z0-9]+/g, '_'), message: reason };
    }
  }

  if (status >= 500) {
    console.error(err);
  }
  res.status(status).json(body);
};
