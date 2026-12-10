import { Response } from 'express';
import { ErrorDetail } from './app-error';

export const sendSuccess = (
  res: Response,
  statusCode: number,
  message: string,
  data: unknown = null,
  meta?: Record<string, unknown>,
): void => {
  res.status(statusCode).json({
    success: true,
    message,
    data,
    ...(meta ? { meta } : {}),
  });
};

export const sendError = (
  res: Response,
  statusCode: number,
  message: string,
  errors: ErrorDetail[] = [],
): void => {
  res.status(statusCode).json({ success: false, message, errors });
};
