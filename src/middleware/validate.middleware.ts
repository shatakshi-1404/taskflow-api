import { RequestHandler } from 'express';
import { ZodError, ZodTypeAny } from 'zod';
import { AppError, ErrorDetail } from '../utils/app-error';

interface ValidationSchemas {
  body?: ZodTypeAny;
  params?: ZodTypeAny;
  query?: ZodTypeAny;
}

const formatIssues = (location: string, error: ZodError): ErrorDetail[] =>
  error.issues.map((issue) => ({
    field: issue.path.join('.') || location,
    message: issue.message,
  }));

export const validate =
  (schemas: ValidationSchemas): RequestHandler =>
  (req, res, next) => {
    const errors: ErrorDetail[] = [];

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (result.success) req.body = result.data;
      else errors.push(...formatIssues('body', result.error));
    }

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) errors.push(...formatIssues('params', result.error));
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (result.success) res.locals.query = result.data;
      else errors.push(...formatIssues('query', result.error));
    }

    if (errors.length > 0) {
      next(new AppError(400, 'Validation failed', errors));
      return;
    }
    next();
  };
