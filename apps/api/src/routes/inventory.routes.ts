import { Router } from 'express';
import { z } from 'zod';
import * as ctrl from '../controllers/inventory.controller';
import { authenticate, requirePermission } from '../middleware/auth';
import { uploadLimiter } from '../middleware/security';
import { importUpload } from '../middleware/upload';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../utils/asyncHandler';
import { objectId } from '../utils/sanitize';
import {
  adminInventoryQuery,
  importConfirmSchema,
  inventoryCreateSchema,
  inventoryUpdateSchema,
  publicInventoryQuery,
} from '../validators/inventory.validators';

const idParam = validate(z.object({ id: objectId }), 'params');

export const inventoryRouter = Router();
// Bulk import routes MUST come before /:id so Express matches them first.
inventoryRouter.post(
  '/import/preview',
  authenticate,
  requirePermission('inventory:import'),
  uploadLimiter,
  importUpload.single('file'),
  asyncHandler(ctrl.previewImport),
);
inventoryRouter.post(
  '/import/confirm',
  authenticate,
  requirePermission('inventory:import'),
  validate(importConfirmSchema),
  asyncHandler(ctrl.confirmImport),
);

inventoryRouter.get('/', validate(publicInventoryQuery, 'query'), asyncHandler(ctrl.listPublicInventory));
inventoryRouter.get('/:id', idParam, asyncHandler(ctrl.getPublicInventoryItem));
inventoryRouter.post('/', authenticate, requirePermission('inventory:write'), validate(inventoryCreateSchema), asyncHandler(ctrl.createInventoryItem));
inventoryRouter.put('/:id', authenticate, requirePermission('inventory:write'), idParam, validate(inventoryUpdateSchema), asyncHandler(ctrl.updateInventoryItem));
inventoryRouter.delete('/:id', authenticate, requirePermission('inventory:write'), idParam, asyncHandler(ctrl.deleteInventoryItem));

export const adminInventoryRouter = Router();
adminInventoryRouter.use(authenticate);
adminInventoryRouter.get('/', validate(adminInventoryQuery, 'query'), asyncHandler(ctrl.listAdminInventory));
adminInventoryRouter.get('/:id', idParam, asyncHandler(ctrl.getAdminInventoryItem));
