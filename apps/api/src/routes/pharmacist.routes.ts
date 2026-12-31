import { Router } from 'express';
import { z } from 'zod';
import * as ctrl from '../controllers/pharmacist.controller';
import { authenticate, requirePermission } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../utils/asyncHandler';
import { objectId } from '../utils/sanitize';
import {
  consentSchema,
  createPharmacistSchema,
  publishSchema,
  updatePharmacistSchema,
  verificationActionSchema,
} from '../validators/records.validators';

const idParam = validate(z.object({ id: objectId }), 'params');

export const pharmacistRouter = Router();
pharmacistRouter.get('/', asyncHandler(ctrl.listPublicPharmacists));
pharmacistRouter.post('/', authenticate, requirePermission('pharmacist:write'), validate(createPharmacistSchema), asyncHandler(ctrl.createPharmacist));
pharmacistRouter.put('/:id', authenticate, requirePermission('pharmacist:write'), idParam, validate(updatePharmacistSchema), asyncHandler(ctrl.updatePharmacist));
pharmacistRouter.delete('/:id', authenticate, requirePermission('pharmacist:write'), idParam, asyncHandler(ctrl.deletePharmacist));
pharmacistRouter.put(
  '/:id/consent',
  authenticate,
  requirePermission('pharmacist:write'),
  idParam,
  validate(consentSchema),
  asyncHandler(ctrl.recordConsent),
);
pharmacistRouter.post(
  '/:id/verification',
  authenticate,
  requirePermission('pharmacist:write'),
  idParam,
  validate(verificationActionSchema),
  asyncHandler(ctrl.transitionVerification),
);
pharmacistRouter.put('/:id/publish', authenticate, requirePermission('pharmacist:write'), idParam, validate(publishSchema), asyncHandler(ctrl.togglePublish));

export const adminPharmacistRouter = Router();
adminPharmacistRouter.get('/', authenticate, asyncHandler(ctrl.listAdminPharmacists));
