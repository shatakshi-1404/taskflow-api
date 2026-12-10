/// <reference path="../types/express.d.ts" />
import { Request, RequestHandler } from 'express';
import { TokenExpiredError } from 'jsonwebtoken';
import { AppError } from '../utils/app-error';
import { verifyToken } from '../utils/jwt';

export const authenticate: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    next(new AppError(401, 'Authentication required'));
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  let userId: string;
  try {
    userId = verifyToken(token).userId;
  } catch (error) {
    next(
      new AppError(401, error instanceof TokenExpiredError ? 'Token has expired' : 'Invalid token'),
    );
    return;
  }

  req.user = { id: userId };
  next();
};

/** Returns the authenticated user. The id always comes from the verified JWT, never the client body. */
export const requireUser = (req: Request): { id: string } => {
  if (!req.user) throw new AppError(401, 'Authentication required');
  return req.user;
};
