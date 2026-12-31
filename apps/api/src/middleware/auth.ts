import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { hasPermission, type Permission, type Role } from '../config/permissions';
import { User } from '../models';
import { ApiError } from '../utils/ApiError';

interface SessionPayload {
  sub: string;
  role: Role;
  tv: number;
}

export function signSession(user: { id: string; role: Role; tokenVersion: number }): string {
  return jwt.sign({ sub: user.id, role: user.role, tv: user.tokenVersion } satisfies SessionPayload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    issuer: 'dawaidesk-api',
    audience: 'dawaidesk-admin',
  });
}

/** Requires a valid session cookie; re-loads the user on every request so
 *  deactivation, role changes and password resets take effect immediately. */
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const token: string | undefined = req.cookies?.[env.COOKIE_NAME];
    if (!token) throw ApiError.unauthenticated();

    let payload: SessionPayload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET, {
        issuer: 'dawaidesk-api',
        audience: 'dawaidesk-admin',
      }) as SessionPayload;
    } catch {
      throw ApiError.unauthenticated('Your session has expired. Please sign in again.');
    }

    const user = await User.findById(payload.sub).lean();
    if (!user || !user.isActive || (user.tokenVersion ?? 0) !== payload.tv) {
      throw ApiError.unauthenticated('Your session is no longer valid. Please sign in again.');
    }

    req.user = {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role as Role,
      pharmacyId: String(user.pharmacy),
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function requirePermission(...permissions: Permission[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(ApiError.unauthenticated());
    const allowed = permissions.every((p) => hasPermission(req.user!.role, p));
    if (!allowed) return next(ApiError.forbidden());
    next();
  };
}
