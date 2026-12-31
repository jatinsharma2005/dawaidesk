import { Router } from 'express';
import { z } from 'zod';
import * as ctrl from '../controllers/auth.controller';
import { authenticate, requirePermission } from '../middleware/auth';
import { loginLimiter } from '../middleware/security';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../utils/asyncHandler';
import { objectId } from '../utils/sanitize';
import { changePasswordSchema, createUserSchema, loginSchema, updateUserSchema } from '../validators/auth.validators';

export const authRouter = Router();
authRouter.post('/login', loginLimiter, validate(loginSchema), asyncHandler(ctrl.login));
authRouter.post('/logout', (req, res, next) => authenticate(req, res, () => next()), asyncHandler(ctrl.logout));
authRouter.get('/me', authenticate, asyncHandler(ctrl.me));
authRouter.put('/password', authenticate, validate(changePasswordSchema), asyncHandler(ctrl.changePassword));

export const adminUsersRouter = Router();
adminUsersRouter.use(authenticate, requirePermission('users:manage'));
adminUsersRouter.get('/', asyncHandler(ctrl.listUsers));
adminUsersRouter.post('/', validate(createUserSchema), asyncHandler(ctrl.createUser));
adminUsersRouter.put('/:id', validate(z.object({ id: objectId }), 'params'), validate(updateUserSchema), asyncHandler(ctrl.updateUser));
