import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { MulterError } from 'multer';
import { ApiError } from '../utils/ApiError';
import { logger } from '../utils/logger';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction) {
  next(ApiError.notFound(`Route ${req.method} ${req.path} does not exist.`));
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  let apiError: ApiError;

  if (err instanceof ApiError) {
    apiError = err;
  } else if (err instanceof MulterError) {
    apiError =
      err.code === 'LIMIT_FILE_SIZE'
        ? new ApiError(413, 'PAYLOAD_TOO_LARGE', 'The file is larger than the allowed size.')
        : ApiError.badRequest(`Upload rejected: ${err.message}`);
  } else if (err instanceof mongoose.Error.ValidationError) {
    apiError = ApiError.validation(
      'Please correct the highlighted fields.',
      Object.values(err.errors).map((e) => ({ field: e.path, message: e.message })),
    );
  } else if (err instanceof mongoose.Error.CastError) {
    apiError = ApiError.badRequest(`Invalid value for ${err.path}.`);
  } else if (typeof err === 'object' && err && 'code' in err && (err as { code: unknown }).code === 11000) {
    const keyValue = (err as { keyValue?: Record<string, unknown> }).keyValue ?? {};
    apiError = ApiError.conflict('A record with the same details already exists.', { fields: Object.keys(keyValue) });
  } else if (typeof err === 'object' && err && 'type' in err && (err as { type: string }).type === 'entity.too.large') {
    apiError = new ApiError(413, 'PAYLOAD_TOO_LARGE', 'The request body is too large.');
  } else if (typeof err === 'object' && err && 'type' in err && (err as { type: string }).type === 'entity.parse.failed') {
    apiError = ApiError.badRequest('The request body is not valid JSON.');
  } else {
    logger.error({ err, path: req.path, method: req.method }, 'Unhandled error');
    apiError = new ApiError(500, 'INTERNAL_ERROR', 'Something went wrong on our side. Please try again.');
  }

  if (apiError.status >= 500) {
    logger.error({ code: apiError.code, path: req.path }, apiError.message);
  }

  res.status(apiError.status).json({
    success: false,
    error: {
      code: apiError.code,
      message: apiError.message,
      ...(apiError.details !== undefined ? { details: apiError.details } : {}),
    },
  });
}
