import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { AuditLog, Pharmacy, User } from '../src/models';
import { startTestEnv, type TestEnv } from './setup';

const SAMPLE_PDF = Buffer.from('%PDF-1.4\n1 0 obj <<>> endobj\n%%EOF\n', 'utf8');
const SAMPLE_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

describe('DawaiDesk REST API — end-to-end suite', () => {
  let env: TestEnv;
  const app = createApp();
  const ownerAgent = request.agent(app);
  const adminAgent = request.agent(app);
  const staffAgent = request.agent(app);

  let pharmacyId: string;

  beforeAll(async () => {
    env = await startTestEnv();

    const pharmacy = await Pharmacy.create({
      name: 'Aarogya Medical Store',
      slug: 'aarogya-medical-store',
      category: 'retail',
      categoryLabel: 'Retail Pharmacy',
      licenceHolderName: 'Rajesh Kumar Srivastava',
      address: { line1: 'Shop 14, Vivek Khand', city: 'Lucknow', state: 'Uttar Pradesh', pincode: '226010' },
      contact: { phone: '+91 98765 43210', email: 'care@aarogyamedical.example' },
      website: { publicUrl: 'https://aarogya.example' },
      isDemo: true,
    });
    pharmacyId = String(pharmacy._id);

    const hash = await bcrypt.hash('TestPass!2026', 10);
    await User.create([
      { pharmacy: pharmacy._id, name: 'Owner User', email: 'owner@test.example', passwordHash: hash, role: 'owner' },
      { pharmacy: pharmacy._id, name: 'Admin User', email: 'admin@test.example', passwordHash: hash, role: 'admin' },
      { pharmacy: pharmacy._id, name: 'Staff User', email: 'staff@test.example', passwordHash: hash, role: 'staff' },
    ]);
  });

  afterAll(async () => {
    await env.cleanup();
  });

  describe('Authentication & Authorisation', () => {
    it('blocks unauthenticated access to all admin endpoints', async () => {
      const checks = await Promise.all([
        request(app).get('/api/auth/me'),
        request(app).get('/api/admin/pharmacy'),
        request(app).get('/api/admin/overview'),
        request(app).get('/api/admin/licence'),
        request(app).get('/api/admin/pharmacist'),
        request(app).get('/api/admin/inventory'),
        request(app).get('/api/compliance'),
        request(app).get('/api/audit-logs'),
        request(app).post('/api/inventory').send({ name: 'Test' }),
      ]);
      for (const res of checks) {
        expect(res.status).toBe(401);
      }
    });

    it('rejects invalid credentials and signs in valid users with an HTTP-only cookie', async () => {
      const bad = await request(app).post('/api/auth/login').send({ email: 'owner@test.example', password: 'WrongPassword1' });
      expect(bad.status).toBe(401);

      const ok = await ownerAgent.post('/api/auth/login').send({ email: 'owner@test.example', password: 'TestPass!2026' });
      expect(ok.status).toBe(200);
      expect(ok.body.data.user.role).toBe('owner');
      const rawCookie = ok.headers['set-cookie'] as unknown;
      const setCookie = Array.isArray(rawCookie) ? (rawCookie as string[]) : typeof rawCookie === 'string' ? [rawCookie] : [];
      expect(setCookie.some((c) => c.includes('dd_session=') && c.includes('HttpOnly'))).toBe(true);

      const me = await ownerAgent.get('/api/auth/me');
      expect(me.status).toBe(200);
      expect(me.body.data.user.email).toBe('owner@test.example');

      await adminAgent.post('/api/auth/login').send({ email: 'admin@test.example', password: 'TestPass!2026' }).expect(200);
      await staffAgent.post('/api/auth/login').send({ email: 'staff@test.example', password: 'TestPass!2026' }).expect(200);
    });

    it('enforces role-based permissions for staff and admin', async () => {
      // Staff cannot edit pharmacy profile, read audit logs, or manage users
      await staffAgent.put('/api/pharmacy').send({ name: 'Hijacked' }).expect(403);
      await staffAgent.get('/api/audit-logs').expect(403);
      await staffAgent.get('/api/admin/users').expect(403);

      // Admin cannot manage users
      await adminAgent.get('/api/admin/users').expect(403);

      // Owner can list users
      const users = await ownerAgent.get('/api/admin/users').expect(200);
      expect(users.body.data.length).toBe(3);
    });
  });

  describe('Pharmacy Profile CRUD & Public Reflection', () => {
    it('persists profile updates and reflects them immediately on public GET /api/pharmacy', async () => {
      const updated = await ownerAgent
        .put('/api/pharmacy')
        .send({
          name: 'Aarogya Medical Store — Gomti Nagar',
          tagline: 'Updated neighbourhood pharmacy information',
          contact: { phone: '+91 98765 00001', email: 'care@aarogyamedical.example' },
        })
        .expect(200);
      expect(updated.body.data.name).toBe('Aarogya Medical Store — Gomti Nagar');

      const pub = await request(app).get('/api/pharmacy').expect(200);
      expect(pub.body.data.pharmacy.name).toBe('Aarogya Medical Store — Gomti Nagar');
      expect(pub.body.data.pharmacy.contact.phone).toBe('+91 98765 00001');
      // Private documents list must not leak publicly
      expect(pub.body.data.pharmacy.documents).toBeUndefined();
    });
  });

  describe('Drug Licence Workflow & Private Document Protection', () => {
    let licenceId: string;
    let docAssetId: string;

    it('rejects disguised non-PDF files via magic-byte sniffing', async () => {
      const res = await ownerAgent
        .post('/api/admin/media')
        .field('purpose', 'licence_document')
        .attach('file', Buffer.from('<script>alert(1)</script>'), 'fake.pdf');
      expect(res.status).toBe(415);
    });

    it('separates upload, verification and publication states and never exposes private docs publicly', async () => {
      const upload = await ownerAgent
        .post('/api/admin/media')
        .field('purpose', 'licence_document')
        .attach('file', SAMPLE_PDF, 'form20.pdf')
        .expect(201);
      docAssetId = upload.body.data.id;
      expect(upload.body.data.visibility).toBe('private');

      // Public media route MUST NOT serve private licence documents
      await request(app).get(`/api/media/${docAssetId}`).expect(404);
      // Unauthenticated admin media route MUST return 401
      await request(app).get(`/api/admin/media/${docAssetId}`).expect(401);
      // Authenticated owner can download it
      await ownerAgent.get(`/api/admin/media/${docAssetId}`).expect(200);

      const created = await adminAgent
        .post('/api/licence')
        .send({
          licenceType: 'Form 20',
          licenceNumber: 'DEMO-UP-LKO-20-9999',
          licenceHolderName: 'Rajesh Kumar Srivastava',
          premisesAddress: 'Shop 14, Vivek Khand, Lucknow 226010',
          document: docAssetId,
          internalNotes: 'CONFIDENTIAL INSPECTION NOTE',
        })
        .expect(201);

      licenceId = created.body.data.id;
      expect(created.body.data.verificationStatus).toBe('document_uploaded');
      expect(created.body.data.isPublished).toBe(false);

      // Cannot publish before owner verifies
      await adminAgent.put(`/api/licence/${licenceId}/publish`).send({ isPublished: true }).expect(412);

      // Admin can submit, cannot verify
      await adminAgent.post(`/api/licence/${licenceId}/verification`).send({ action: 'submit' }).expect(200);
      await adminAgent.post(`/api/licence/${licenceId}/verification`).send({ action: 'verify' }).expect(403);

      // Owner verifies and publishes
      await ownerAgent.post(`/api/licence/${licenceId}/verification`).send({ action: 'verify', note: 'Checked original' }).expect(200);
      await ownerAgent.put(`/api/licence/${licenceId}/publish`).send({ isPublished: true }).expect(200);

      const pub = await request(app).get('/api/licence').expect(200);
      expect(pub.body.data).toHaveLength(1);
      expect(pub.body.data[0].licenceNumber).toBe('DEMO-UP-LKO-20-9999');
      expect(pub.body.data[0].internalNotes).toBeUndefined();
      expect(pub.body.data[0].document).toBeUndefined();
    });
  });

  describe('Pharmacist Consent & Verification Workflow', () => {
    it('requires both consent and verification before publishing and unpublishes when consent is withdrawn', async () => {
      const photo = await ownerAgent
        .post('/api/admin/media')
        .field('purpose', 'pharmacist_photo')
        .attach('file', SAMPLE_PNG, 'portrait.png')
        .expect(201);
      const cert = await ownerAgent
        .post('/api/admin/media')
        .field('purpose', 'pharmacist_document')
        .attach('file', SAMPLE_PDF, 'cert.pdf')
        .expect(201);

      const created = await ownerAgent
        .post('/api/pharmacist')
        .send({
          fullName: 'Ananya Verma',
          qualification: 'B.Pharm',
          registrationNumber: 'DEMO-UPPC-99001',
          stateCouncil: 'Uttar Pradesh Pharmacy Council',
          registrationStatus: 'active',
          photo: photo.body.data.id,
          document: cert.body.data.id,
          isPrimary: true,
        })
        .expect(201);
      const id = created.body.data.id;

      // Publish blocked without verification and consent
      await ownerAgent.put(`/api/pharmacist/${id}/publish`).send({ isPublished: true }).expect(412);

      // Verify only — still blocked without consent
      await ownerAgent.post(`/api/pharmacist/${id}/verification`).send({ action: 'verify' }).expect(200);
      await ownerAgent.put(`/api/pharmacist/${id}/publish`).send({ isPublished: true }).expect(412);

      // Record consent then publish
      await ownerAgent.put(`/api/pharmacist/${id}/consent`).send({ publicDisplay: true, method: 'Signed form' }).expect(200);
      await ownerAgent.put(`/api/pharmacist/${id}/publish`).send({ isPublished: true }).expect(200);

      const pub = await request(app).get('/api/pharmacist').expect(200);
      expect(pub.body.data).toHaveLength(1);
      expect(pub.body.data[0].photoUrl).toContain('/api/media/');
      expect(pub.body.data[0].document).toBeUndefined();

      // Updating pharmacist with isPrimary=true must work cleanly under sanitizeFilter
      await ownerAgent.put(`/api/pharmacist/${id}`).send({ isPrimary: true }).expect(200);

      // Withdrawing consent immediately unpublishes
      await ownerAgent.put(`/api/pharmacist/${id}/consent`).send({ publicDisplay: false }).expect(200);
      const pubAfter = await request(app).get('/api/pharmacist').expect(200);
      expect(pubAfter.body.data).toHaveLength(0);
    });
  });

  describe('Inventory CRUD, Private Fields & Hospital Disclosure Mode', () => {
    let medId: string;

    it('adds, searches, updates and deletes medicines while hiding private commercial fields', async () => {
      const created = await staffAgent
        .post('/api/inventory')
        .send({
          name: 'Paracetamol 650 mg',
          brandName: 'Dolo-650',
          genericName: 'Paracetamol IP 650 mg',
          manufacturer: 'Micro Labs Ltd.',
          category: 'Analgesic',
          packSize: 'Strip of 15 tablets',
          strength: '650 mg',
          dosageForm: 'Tablet',
          availability: 'in_stock',
          isPublished: true,
          hospitalDisclosure: { ptr: 24.5, ptc: 33.76 },
          internal: { purchaseCost: 19.2, supplier: 'Secret Wholesale Co', notes: 'Margin 22%' },
        })
        .expect(201);
      medId = created.body.data.id;

      // Public inventory shows item without private commercial fields or hospital PTR/PTC (retail mode)
      const pub = await request(app).get('/api/inventory?q=Dolo').expect(200);
      expect(pub.body.data).toHaveLength(1);
      expect(pub.body.data[0].name).toBe('Paracetamol 650 mg');
      expect(pub.body.data[0].internal).toBeUndefined();
      expect(pub.body.data[0].disclosure).toBeUndefined();

      // Enable hospital mode -> PTR & PTC become visible publicly
      await ownerAgent.put('/api/pharmacy').send({ category: 'hospital' }).expect(200);
      await ownerAgent
        .put('/api/admin/settings')
        .send({ disclosure: { hospitalModeEnabled: true, showGenericName: true, showPtr: true, showPtc: true } })
        .expect(200);

      const pubHosp = await request(app).get('/api/inventory?q=Dolo').expect(200);
      expect(pubHosp.body.data[0].disclosure).toEqual({ ptr: 24.5, ptc: 33.76 });

      // Switch back to retail -> hospital disclosures automatically disabled
      await ownerAgent.put('/api/pharmacy').send({ category: 'retail' }).expect(200);
      const pubRetail = await request(app).get('/api/inventory?q=Dolo').expect(200);
      expect(pubRetail.body.data[0].disclosure).toBeUndefined();

      // Delete medicine -> disappears from public inventory
      await staffAgent.delete(`/api/inventory/${medId}`).expect(200);
      const pubAfter = await request(app).get('/api/inventory?q=Dolo').expect(200);
      expect(pubAfter.body.data).toHaveLength(0);
    });
  });

  describe('Bulk CSV Import Validation', () => {
    it('flags invalid and duplicate rows in preview and refuses to import invalid rows silently', async () => {
      const csv = [
        'Medicine Name,Brand Name,Manufacturer,Pack Size,Availability',
        'Cetirizine 10 mg,Cetzine,Dr Reddy,Strip of 10,In Stock',
        'Cetirizine 10 mg,Cetzine,Dr Reddy,Strip of 10,In Stock',
        'Bad Row Medicine,BrandX,,Strip of 10,NotAValidStatus',
      ].join('\n');

      const preview = await ownerAgent
        .post('/api/inventory/import/preview')
        .attach('file', Buffer.from(csv, 'utf8'), 'stock.csv')
        .expect(200);

      expect(preview.body.data.counts).toMatchObject({
        total: 3,
        valid: 1,
        duplicateInFile: 1,
        invalid: 1,
      });

      const confirm = await ownerAgent
        .post('/api/inventory/import/confirm')
        .send({
          rows: preview.body.data.rows.map((r: { rowNumber: number; data: Record<string, unknown> }) => ({
            rowNumber: r.rowNumber,
            data: r.data,
          })),
          onExisting: 'skip',
        })
        .expect(200);

      expect(confirm.body.data.created).toBe(1);
      expect(confirm.body.data.rejectedCount).toBe(2);
    });
  });

  describe('QR Code, Overview, Compliance & Immutable Audit Logs', () => {
    it('loads dashboard overview, public compliance and admin compliance cleanly under sanitizeFilter', async () => {
      const overview = await ownerAgent.get('/api/admin/overview').expect(200);
      expect(overview.body.data.pharmacy.name).toBe('Aarogya Medical Store — Gomti Nagar');
      expect(overview.body.data.completion.total).toBeGreaterThan(0);
      expect(overview.body.data.compliance.total).toBeGreaterThan(0);

      const pubComp = await request(app).get('/api/public/compliance').expect(200);
      expect(pubComp.body.data.disclosureStandards.length).toBeGreaterThan(0);
    });

    it('generates QR code and reflects readiness in compliance checklist', async () => {
      const qr = await ownerAgent.post('/api/qr/generate').send({ size: 512, margin: 2 }).expect(200);
      expect(qr.body.data.url).toBe('https://aarogya.example');
      expect(qr.body.data.png).toMatch(/^data:image\/png;base64,/);
      expect(qr.body.data.svg).toContain('<svg');

      const compliance = await ownerAgent.get('/api/compliance').expect(200);
      const qrCheck = compliance.body.data.items.find((i: { key: string }) => i.key === 'qr_ready');
      expect(qrCheck.status).toBe('complete');
      expect(qrCheck.requirementLevel).toBe('pending_verification');
    });

    it('records audit logs, supports date range filters and prevents modification or deletion', async () => {
      const yesterday = new Date(Date.now() - 86_400_000).toISOString();
      const tomorrow = new Date(Date.now() + 86_400_000).toISOString();
      const logs = await ownerAgent
        .get(`/api/audit-logs?limit=50&from=${encodeURIComponent(yesterday)}&to=${encodeURIComponent(tomorrow)}`)
        .expect(200);
      expect(logs.body.data.length).toBeGreaterThan(5);
      const actions = logs.body.data.map((l: { action: string }) => l.action);
      expect(actions).toContain('auth.login');
      expect(actions).toContain('pharmacy.updated');
      expect(actions).toContain('inventory.bulk_imported');
      expect(actions).toContain('qr.generated');

      // Append-only enforcement at model layer
      const anyLog = await AuditLog.findOne({ pharmacy: pharmacyId });
      expect(anyLog).not.toBeNull();
      await expect(AuditLog.updateOne({ _id: anyLog!._id }, { $set: { summary: 'tampered' } })).rejects.toThrow(/immutable/i);
      await expect(AuditLog.deleteOne({ _id: anyLog!._id })).rejects.toThrow(/immutable/i);
    });
  });
});
