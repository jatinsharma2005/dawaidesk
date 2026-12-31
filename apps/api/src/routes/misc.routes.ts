import { Router } from 'express';
import { z } from 'zod';
import * as complianceCtrl from '../controllers/compliance.controller';
import * as auditCtrl from '../controllers/audit.controller';
import * as qrCtrl from '../controllers/qr.controller';
import * as mediaCtrl from '../controllers/media.controller';
import { authenticate, requirePermission } from '../middleware/auth';
import { uploadLimiter } from '../middleware/security';
import { mediaUpload } from '../middleware/upload';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../utils/asyncHandler';
import { objectId } from '../utils/sanitize';
import { auditQuerySchema, complianceUpdateSchema, qrGenerateSchema } from '../validators/misc.validators';

const idParam = validate(z.object({ id: objectId }), 'params');

export const complianceRouter = Router();
complianceRouter.get('/', authenticate, asyncHandler(complianceCtrl.getAdminCompliance));
complianceRouter.put('/:id', authenticate, requirePermission('compliance:write'), idParam, validate(complianceUpdateSchema), asyncHandler(complianceCtrl.updateComplianceItem));

export const publicComplianceRouter = Router();
publicComplianceRouter.get('/', asyncHandler(complianceCtrl.getPublicCompliance));

export const auditRouter = Router();
auditRouter.get('/', authenticate, requirePermission('audit:read'), validate(auditQuerySchema, 'query'), asyncHandler(auditCtrl.listAuditLogs));

export const qrRouter = Router();
qrRouter.get('/', authenticate, asyncHandler(qrCtrl.getQrInfo));
qrRouter.post('/generate', authenticate, requirePermission('qr:generate'), validate(qrGenerateSchema), asyncHandler(qrCtrl.generateQrCode));

export const publicMediaRouter = Router();
publicMediaRouter.get('/:id', idParam, asyncHandler(mediaCtrl.servePublicMedia));

export const adminMediaRouter = Router();
adminMediaRouter.use(authenticate);
adminMediaRouter.post('/', requirePermission('media:write'), uploadLimiter, mediaUpload.single('file'), asyncHandler(mediaCtrl.uploadMedia));
adminMediaRouter.get('/:id', requirePermission('documents:read'), idParam, asyncHandler(mediaCtrl.serveAdminMedia));
