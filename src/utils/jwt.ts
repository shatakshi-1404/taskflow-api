import jwt, { JsonWebTokenError, SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';

export const signToken = (userId: string): string =>
  jwt.sign({}, env.JWT_SECRET, {
    subject: userId,
    algorithm: 'HS256',
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  });

/** Verifies signature and expiry. Throws JsonWebTokenError / TokenExpiredError on failure. */
export const verifyToken = (token: string): { userId: string } => {
  const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  if (typeof payload === 'string' || typeof payload.sub !== 'string') {
    throw new JsonWebTokenError('Invalid token payload');
  }
  return { userId: payload.sub };
};
