import { Router } from 'express';
import * as ctrl from '../controllers/pharmacy.controller';
import { authenticate, requirePermission } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../utils/asyncHandler';
import { updatePharmacySchema, updateSettingsSchema } from '../validators/pharmacy.validators';

export const pharmacyRouter = Router();
pharmacyRouter.get('/', asyncHandler(ctrl.getPublicProfile));
pharmacyRouter.put('/', authenticate, requirePermission('pharmacy:write'), validate(updatePharmacySchema), asyncHandler(ctrl.updateProfile));

export const adminPharmacyRouter = Router();
adminPharmacyRouter.use(authenticate);
adminPharmacyRouter.get('/pharmacy', asyncHandler(ctrl.getAdminProfile));
adminPharmacyRouter.put('/settings', requirePermission('settings:write'), validate(updateSettingsSchema), asyncHandler(ctrl.updateSettings));
adminPharmacyRouter.get('/overview', asyncHandler(ctrl.getOverview));
