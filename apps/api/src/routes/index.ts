import { Router } from 'express';
import mongoose from 'mongoose';
import { adminUsersRouter, authRouter } from './auth.routes';
import { adminInventoryRouter, inventoryRouter } from './inventory.routes';
import { adminLicenceRouter, licenceRouter } from './licence.routes';
import {
  adminMediaRouter,
  auditRouter,
  complianceRouter,
  publicComplianceRouter,
  publicMediaRouter,
  qrRouter,
} from './misc.routes';
import { adminPharmacistRouter, pharmacistRouter } from './pharmacist.routes';
import { adminPharmacyRouter, pharmacyRouter } from './pharmacy.routes';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({
    success: true,
    data: {
      status: 'ok',
      database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    },
  });
});

// Auth
apiRouter.use('/auth', authRouter);

// Core REST resources
apiRouter.use('/pharmacy', pharmacyRouter);
apiRouter.use('/licence', licenceRouter);
apiRouter.use('/pharmacist', pharmacistRouter);
apiRouter.use('/inventory', inventoryRouter);
apiRouter.use('/compliance', complianceRouter);
apiRouter.use('/audit-logs', auditRouter);
apiRouter.use('/qr', qrRouter);

// Public read-only supplements
apiRouter.use('/public/compliance', publicComplianceRouter);
apiRouter.use('/media', publicMediaRouter);

// Authenticated admin endpoints
apiRouter.use('/admin', adminPharmacyRouter);
apiRouter.use('/admin/licence', adminLicenceRouter);
apiRouter.use('/admin/pharmacist', adminPharmacistRouter);
apiRouter.use('/admin/inventory', adminInventoryRouter);
apiRouter.use('/admin/media', adminMediaRouter);
apiRouter.use('/admin/users', adminUsersRouter);
