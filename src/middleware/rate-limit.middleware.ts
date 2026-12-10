import rateLimit from 'express-rate-limit';
import { env } from '../config/env';

const createLimiter = (limit: number) =>
  rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Too many requests, please try again later',
      errors: [],
    },
  });

export const globalRateLimiter = createLimiter(env.RATE_LIMIT_MAX);
export const authRateLimiter = createLimiter(env.AUTH_RATE_LIMIT_MAX);
