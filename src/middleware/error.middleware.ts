import { NextFunction, Request, RequestHandler, Response } from 'express';
import { Prisma } from '@prisma/client';
import { env } from '../config/env';
import { sendError } from '../utils/api-response';
import { AppError } from '../utils/app-error';

export const notFoundHandler: RequestHandler = (req, res) => {
  sendError(res, 404, `Route not found: ${req.method} ${req.originalUrl}`);
};

export const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  if (err instanceof AppError) {
    sendError(res, err.statusCode, err.message, err.errors);
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      sendError(res, 409, 'Resource already exists');
      return;
    }
    if (err.code === 'P2025') {
      sendError(res, 404, 'Resource not found');
      return;
    }
  }

  // Malformed JSON from express.json()
  if (err instanceof SyntaxError && 'body' in err) {
    sendError(res, 400, 'Malformed JSON in request body');
    return;
  }

  // Body larger than the configured limit
  if (typeof err === 'object' && err !== null && (err as { type?: string }).type === 'entity.too.large') {
    sendError(res, 413, 'Request body too large');
    return;
  }

  if (env.NODE_ENV !== 'test') {
    console.error('Unhandled error:', err);
  }
  // Never leak stack traces or internals to the client
  sendError(res, 500, 'Internal server error');
};
