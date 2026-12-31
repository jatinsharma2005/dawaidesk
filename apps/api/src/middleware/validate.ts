import type { NextFunction, Request, Response } from 'express';
import { ZodError, type ZodTypeAny, type z } from 'zod';
import { ApiError } from '../utils/ApiError';

type Source = 'body' | 'query' | 'params';

export function formatZodError(error: ZodError) {
  return error.issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
  }));
}

/** Validates and replaces req[source] with the parsed (stripped, coerced) value. */
export function validate<S extends ZodTypeAny>(schema: S, source: Source = 'body') {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      return next(ApiError.validation('Please correct the highlighted fields.', formatZodError(result.error)));
    }
    if (source === 'query') {
      // req.query is a getter in Express 5 and read-only in some setups; store separately.
      (req as Request & { validatedQuery: unknown }).validatedQuery = result.data;
    } else {
      req[source] = result.data;
    }
    next();
  };
}

export function getQuery<S extends ZodTypeAny>(req: Request): z.infer<S> {
  return (req as Request & { validatedQuery: z.infer<S> }).validatedQuery;
}
