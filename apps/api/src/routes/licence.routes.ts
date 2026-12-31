import { Router } from 'express';
import { z } from 'zod';
import * as ctrl from '../controllers/licence.controller';
import { authenticate, requirePermission } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../utils/asyncHandler';
import { objectId } from '../utils/sanitize';
import { createLicenceSchema, publishSchema, updateLicenceSchema, verificationActionSchema } from '../validators/records.validators';

const idParam = validate(z.object({ id: objectId }), 'params');

export const licenceRouter = Router();
licenceRouter.get('/', asyncHandler(ctrl.listPublicLicences));
licenceRouter.post('/', authenticate, requirePermission('licence:write'), validate(createLicenceSchema), asyncHandler(ctrl.createLicence));
licenceRouter.put('/:id', authenticate, requirePermission('licence:write'), idParam, validate(updateLicenceSchema), asyncHandler(ctrl.updateLicence));
licenceRouter.delete('/:id', authenticate, requirePermission('licence:write'), idParam, asyncHandler(ctrl.deleteLicence));
licenceRouter.post(
  '/:id/verification',
  authenticate,
  requirePermission('licence:write'),
  idParam,
  validate(verificationActionSchema),
  asyncHandler(ctrl.transitionVerification),
);
licenceRouter.put('/:id/publish', authenticate, requirePermission('licence:write'), idParam, validate(publishSchema), asyncHandler(ctrl.togglePublish));

export const adminLicenceRouter = Router();
adminLicenceRouter.get('/', authenticate, asyncHandler(ctrl.listAdminLicences));
