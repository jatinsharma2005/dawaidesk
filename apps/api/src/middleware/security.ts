import type { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';

const passthrough = (_req: Request, _res: Response, next: NextFunction) => next();

function limiter(windowMs: number, limit: number, message: string) {
  if (!env.RATE_LIMIT_ENABLED || env.isTest) return passthrough;
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new ApiError(429, 'RATE_LIMITED', message)),
  });
}

export const apiLimiter = limiter(15 * 60 * 1000, 600, 'Too many requests. Please wait a few minutes and try again.');
export const loginLimiter = limiter(15 * 60 * 1000, 10, 'Too many sign-in attempts. Please wait 15 minutes and try again.');
export const uploadLimiter = limiter(15 * 60 * 1000, 60, 'Too many uploads. Please wait a few minutes and try again.');

/**
 * CSRF defence in depth. Session cookies are SameSite=Lax; in addition, any
 * state-changing request that carries an Origin header must come from an
 * allowed origin.
 */
export function originGuard(req: Request, _res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (!origin) return next();
  const host = req.get('x-forwarded-host') ?? req.get('host');
  let sameHost = false;
  try {
    sameHost = new URL(origin).host === host;
  } catch {
    sameHost = false;
  }
  if (sameHost || env.corsOrigins.includes(origin)) return next();
  next(ApiError.forbidden('Request origin is not allowed.'));
}
