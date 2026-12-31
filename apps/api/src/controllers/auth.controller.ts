import type { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { permissionsFor } from '../config/permissions';
import { User } from '../models';
import { signSession } from '../middleware/auth';
import { recordAudit } from '../services/audit.service';
import { ApiError } from '../utils/ApiError';
import { sendSuccess } from '../utils/response';

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
const BCRYPT_ROUNDS = 12;

function cookieOptions() {
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 8 * 60 * 60 * 1000,
  };
}

export async function login(req: Request, res: Response) {
  const { email, password } = req.body as { email: string; password: string };
  const user = await User.findOne({ email }).select('+passwordHash +failedLoginAttempts +lockUntil');

  if (!user || !user.isActive) {
    // Perform a dummy compare to reduce timing differences.
    await bcrypt.compare(password, '$2a$12$invalidhashpaddingstring00000000000000000000000000000');
    throw ApiError.unauthenticated('Invalid email or password.');
  }

  if (user.lockUntil && user.lockUntil > new Date()) {
    throw new ApiError(
      429,
      'RATE_LIMITED',
      'This account is temporarily locked after repeated failed sign-in attempts. Try again in a few minutes.',
    );
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    const attempts = (user.failedLoginAttempts ?? 0) + 1;
    const lockUntil = attempts >= MAX_FAILED_ATTEMPTS ? new Date(Date.now() + LOCK_MINUTES * 60_000) : undefined;
    await User.updateOne(
      { _id: user._id },
      { $set: { failedLoginAttempts: lockUntil ? 0 : attempts, ...(lockUntil ? { lockUntil } : {}) } },
    );
    throw ApiError.unauthenticated('Invalid email or password.');
  }

  user.failedLoginAttempts = 0;
  user.lockUntil = undefined;
  user.lastLoginAt = new Date();
  await user.save();

  const token = signSession({ id: String(user._id), role: user.role, tokenVersion: user.tokenVersion ?? 0 });
  res.cookie(env.COOKIE_NAME, token, cookieOptions());

  const actor = {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    pharmacyId: String(user.pharmacy),
  };
  await recordAudit(req, { action: 'auth.login', entity: 'user', entityId: actor.id, summary: `${user.name} signed in` }, actor);

  return sendSuccess(res, {
    user: {
      id: actor.id,
      name: user.name,
      email: user.email,
      role: user.role,
      lastLoginAt: user.lastLoginAt,
      permissions: permissionsFor(user.role),
    },
  });
}

export async function logout(req: Request, res: Response) {
  if (req.user) {
    await recordAudit(req, {
      action: 'auth.logout',
      entity: 'user',
      entityId: req.user.id,
      summary: `${req.user.name} signed out`,
    });
  }
  res.clearCookie(env.COOKIE_NAME, { ...cookieOptions(), maxAge: undefined });
  return sendSuccess(res, { signedOut: true });
}

export async function me(req: Request, res: Response) {
  const user = await User.findById(req.user!.id).lean();
  if (!user) throw ApiError.unauthenticated();
  return sendSuccess(res, {
    user: {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
      lastLoginAt: user.lastLoginAt ?? null,
      passwordChangedAt: user.passwordChangedAt ?? null,
      permissions: permissionsFor(user.role),
    },
  });
}

export async function changePassword(req: Request, res: Response) {
  const { currentPassword, newPassword } = req.body as { currentPassword: string; newPassword: string };
  const user = await User.findById(req.user!.id).select('+passwordHash');
  if (!user) throw ApiError.unauthenticated();

  const ok = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!ok) {
    throw ApiError.validation('Current password is incorrect.', [{ field: 'currentPassword', message: 'Current password is incorrect' }]);
  }

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  user.passwordChangedAt = new Date();
  await user.save();

  // Issue a fresh session for this browser while invalidating all others.
  const token = signSession({ id: String(user._id), role: user.role, tokenVersion: user.tokenVersion });
  res.cookie(env.COOKIE_NAME, token, cookieOptions());

  await recordAudit(req, {
    action: 'auth.password_changed',
    entity: 'user',
    entityId: String(user._id),
    summary: `${user.name} changed their password`,
  });

  return sendSuccess(res, { changed: true });
}

export async function listUsers(req: Request, res: Response) {
  const users = await User.find({ pharmacy: req.user!.pharmacyId }).sort({ createdAt: 1 });
  return sendSuccess(
    res,
    users.map((u) => ({
      id: String(u._id),
      name: u.name,
      email: u.email,
      role: u.role,
      isActive: u.isActive,
      lastLoginAt: u.lastLoginAt ?? null,
      createdAt: u.createdAt,
    })),
  );
}

export async function createUser(req: Request, res: Response) {
  const { name, email, password, role } = req.body as {
    name: string;
    email: string;
    password: string;
    role: 'owner' | 'admin' | 'staff';
  };
  const exists = await User.exists({ email });
  if (exists) throw ApiError.conflict('An account with this email address already exists.');

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const created = await User.create({
    pharmacy: req.user!.pharmacyId,
    name,
    email,
    passwordHash,
    role,
    isActive: true,
  });

  await recordAudit(req, {
    action: 'user.created',
    entity: 'user',
    entityId: String(created._id),
    summary: `Created ${role} account for ${name} (${email})`,
  });

  return sendSuccess(
    res,
    {
      id: String(created._id),
      name: created.name,
      email: created.email,
      role: created.role,
      isActive: created.isActive,
      createdAt: created.createdAt,
    },
    201,
  );
}

export async function updateUser(req: Request, res: Response) {
  const { id } = req.params;
  const patch = req.body as { name?: string; role?: 'owner' | 'admin' | 'staff'; isActive?: boolean };
  const target = await User.findOne({ _id: id, pharmacy: req.user!.pharmacyId });
  if (!target) throw ApiError.notFound('User account not found.');

  if (String(target._id) === req.user!.id && patch.isActive === false) {
    throw ApiError.badRequest('You cannot deactivate your own account.');
  }
  if (target.role === 'owner' && (patch.role && patch.role !== 'owner' || patch.isActive === false)) {
    const activeOwners = await User.countDocuments({ pharmacy: req.user!.pharmacyId, role: 'owner', isActive: true });
    if (activeOwners <= 1) {
      throw ApiError.badRequest('At least one active owner account is required.');
    }
  }

  const changed: string[] = [];
  if (patch.name !== undefined && patch.name !== target.name) {
    target.name = patch.name;
    changed.push('name');
  }
  if (patch.role !== undefined && patch.role !== target.role) {
    target.role = patch.role;
    changed.push('role');
  }
  if (patch.isActive !== undefined && patch.isActive !== target.isActive) {
    target.isActive = patch.isActive;
    if (!patch.isActive) target.tokenVersion = (target.tokenVersion ?? 0) + 1;
    changed.push('isActive');
  }
  await target.save();

  if (changed.length) {
    await recordAudit(req, {
      action: 'user.updated',
      entity: 'user',
      entityId: String(target._id),
      summary: `Updated account for ${target.name} (${changed.join(', ')})`,
      changes: changed,
    });
  }

  return sendSuccess(res, {
    id: String(target._id),
    name: target.name,
    email: target.email,
    role: target.role,
    isActive: target.isActive,
    lastLoginAt: target.lastLoginAt ?? null,
    createdAt: target.createdAt,
  });
}
