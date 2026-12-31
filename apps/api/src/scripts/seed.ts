/**
 * Development seed script for DawaiDesk.
 *
 * Usage:
 *   npm run seed          – creates fictional demonstration data for Aarogya Medical Store
 *   npm run seed:clear    – removes seeded demonstration data (keeps non-demo records intact)
 *
 * IMPORTANT: All names, licence numbers, registration numbers and stock entries
 * created by this script are FICTIONAL DEMONSTRATION DATA. Replace or remove
 * them before deploying for a real pharmacy, and change the seed password.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { trusted } from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/db';
import {
  AuditLog,
  ComplianceItem,
  DrugLicence,
  InventoryItem,
  MediaAsset,
  Pharmacist,
  Pharmacy,
  User,
} from '../models';
import { ensureComplianceItems } from '../services/compliance.service';
import { storeMedia } from '../services/media.service';

const SEED_EMAIL = process.env.SEED_ADMIN_EMAIL ?? 'owner@aarogyamedical.example';
const SEED_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? 'ChangeMe!2026';

/** Minimal valid PDF bytes used strictly as a fictional sample document attachment. */
function buildSamplePdf(title: string): Buffer {
  const safe = title.replace(/[()\\]/g, '');
  const content = `BT /F1 14 Tf 48 740 Td (${safe}) Tj 0 -24 Td /F1 10 Tf (FICTIONAL DEMONSTRATION DOCUMENT - NOT A REAL GOVERNMENT CERTIFICATE) Tj ET`;
  const body = [
    '%PDF-1.4',
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${content.length} >> stream\n${content}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
    'xref\n0 6\n0000000000 65535 f \n',
    'trailer << /Size 6 /Root 1 0 R >>\nstartxref\n0\n%%EOF\n',
  ].join('\n');
  return Buffer.from(body, 'utf8');
}

const SAMPLE_MEDICINES = [
  {
    name: 'Paracetamol 650 mg',
    brandName: 'Dolo-650',
    genericName: 'Paracetamol IP 650 mg',
    manufacturer: 'Micro Labs Ltd.',
    category: 'Analgesic & Antipyretic',
    packSize: 'Strip of 15 tablets',
    strength: '650 mg',
    dosageForm: 'Tablet',
    availability: 'in_stock',
    publicDescription: 'Standard oral tablet strip. Dispensed as per pharmacist guidance.',
    hospitalDisclosure: { ptr: 24.5, ptc: 33.76 },
  },
  {
    name: 'Amoxicillin & Clavulanic Acid 625 mg',
    brandName: 'Augmentin 625 Duo',
    genericName: 'Amoxicillin 500 mg + Clavulanic Acid 125 mg',
    manufacturer: 'GlaxoSmithKline Pharmaceuticals Ltd.',
    category: 'Antibiotic',
    packSize: 'Strip of 10 tablets',
    strength: '625 mg',
    dosageForm: 'Tablet',
    availability: 'in_stock',
    publicDescription: 'Prescription-only antibiotic. Supplied strictly against a valid prescription.',
    hospitalDisclosure: { ptr: 160.2, ptc: 223.17 },
  },
  {
    name: 'Pantoprazole 40 mg',
    brandName: 'Pan-40',
    genericName: 'Pantoprazole Sodium IP eq. to Pantoprazole 40 mg',
    manufacturer: 'Alkem Laboratories Ltd.',
    category: 'Gastrointestinal',
    packSize: 'Strip of 15 tablets',
    strength: '40 mg',
    dosageForm: 'Tablet',
    availability: 'in_stock',
    publicDescription: 'Gastro-resistant oral tablets.',
    hospitalDisclosure: { ptr: 121.4, ptc: 169.0 },
  },
  {
    name: 'Metformin Hydrochloride SR 500 mg',
    brandName: 'Glycomet-SR 500',
    genericName: 'Metformin Hydrochloride IP 500 mg (Sustained Release)',
    manufacturer: 'USV Private Ltd.',
    category: 'Antidiabetic',
    packSize: 'Strip of 20 tablets',
    strength: '500 mg',
    dosageForm: 'Tablet',
    availability: 'in_stock',
    publicDescription: 'Sustained-release oral tablets. Valid prescription required.',
    hospitalDisclosure: { ptr: 36.1, ptc: 48.2 },
  },
  {
    name: 'Amlodipine 5 mg',
    brandName: 'Amlong 5',
    genericName: 'Amlodipine Besilate IP eq. to Amlodipine 5 mg',
    manufacturer: 'Micro Labs Ltd.',
    category: 'Cardiovascular',
    packSize: 'Strip of 15 tablets',
    strength: '5 mg',
    dosageForm: 'Tablet',
    availability: 'in_stock',
    publicDescription: 'Oral tablets. Supplied against a valid medical prescription.',
    hospitalDisclosure: { ptr: 25.0, ptc: 34.8 },
  },
  {
    name: 'Atorvastatin 10 mg',
    brandName: 'Atorva 10',
    genericName: 'Atorvastatin Calcium IP eq. to Atorvastatin 10 mg',
    manufacturer: 'Zydus Healthcare Ltd.',
    category: 'Cardiovascular',
    packSize: 'Strip of 15 tablets',
    strength: '10 mg',
    dosageForm: 'Tablet',
    availability: 'limited',
    publicDescription: 'Limited strips on shelf; call the counter before visiting.',
    hospitalDisclosure: { ptr: 63.2, ptc: 88.5 },
  },
  {
    name: 'Cetirizine Hydrochloride 10 mg',
    brandName: 'Cetzine 10',
    genericName: 'Cetirizine Hydrochloride IP 10 mg',
    manufacturer: 'Dr. Reddy’s Laboratories Ltd.',
    category: 'Antihistamine',
    packSize: 'Strip of 10 tablets',
    strength: '10 mg',
    dosageForm: 'Tablet',
    availability: 'in_stock',
    publicDescription: 'Film-coated oral tablets.',
    hospitalDisclosure: { ptr: 15.2, ptc: 21.1 },
  },
  {
    name: 'Azithromycin 500 mg',
    brandName: 'Azithral 500',
    genericName: 'Azithromycin IP 500 mg',
    manufacturer: 'Alembic Pharmaceuticals Ltd.',
    category: 'Antibiotic',
    packSize: 'Strip of 5 tablets',
    strength: '500 mg',
    dosageForm: 'Tablet',
    availability: 'in_stock',
    publicDescription: 'Prescription-only oral antibiotic.',
    hospitalDisclosure: { ptr: 94.0, ptc: 131.9 },
  },
  {
    name: 'Oral Rehydration Salts (WHO Formula)',
    brandName: 'Electral Powder',
    genericName: 'Sodium Chloride, Potassium Chloride, Sodium Citrate & Dextrose',
    manufacturer: 'FDC Ltd.',
    category: 'Hydration & Electrolytes',
    packSize: 'Sachet of 21.8 g',
    strength: '21.8 g',
    dosageForm: 'Powder',
    availability: 'in_stock',
    publicDescription: 'WHO-recommended oral rehydration powder sachet.',
    hospitalDisclosure: { ptr: 16.5, ptc: 22.8 },
  },
  {
    name: 'Salbutamol Sulphate Inhaler 100 mcg',
    brandName: 'Asthalin Inhaler',
    genericName: 'Salbutamol Sulphate IP 100 mcg / actuation',
    manufacturer: 'Cipla Ltd.',
    category: 'Respiratory',
    packSize: 'Canister of 200 metered doses',
    strength: '100 mcg',
    dosageForm: 'Inhaler',
    availability: 'limited',
    publicDescription: 'Pressurised metered-dose inhaler. Limited units available.',
    hospitalDisclosure: { ptr: 122.0, ptc: 168.4 },
  },
  {
    name: 'Insulin Glargine 100 IU/mL',
    brandName: 'Basalog One',
    genericName: 'Insulin Glargine rDNA Origin 100 IU/mL',
    manufacturer: 'Biocon Biologics Ltd.',
    category: 'Antidiabetic',
    packSize: 'Prefilled pen 3 mL',
    strength: '100 IU/mL',
    dosageForm: 'Injection',
    availability: 'out_of_stock',
    publicDescription: 'Cold-chain item; currently awaiting distributor replenishment.',
    hospitalDisclosure: { ptr: 410.0, ptc: 565.0 },
  },
  {
    name: 'Cholecalciferol (Vitamin D3) 60,000 IU',
    brandName: 'Uprise-D3 60K',
    genericName: 'Cholecalciferol IP 60,000 IU',
    manufacturer: 'Alkem Laboratories Ltd.',
    category: 'Vitamins & Minerals',
    packSize: 'Strip of 4 softgel capsules',
    strength: '60,000 IU',
    dosageForm: 'Capsule',
    availability: 'in_stock',
    publicDescription: 'Soft gelatin capsules.',
    hospitalDisclosure: { ptr: 92.5, ptc: 128.0 },
  },
  {
    name: 'Povidone-Iodine Ointment 5% w/w',
    brandName: 'Betadine 5% Ointment',
    genericName: 'Povidone-Iodine IP 5% w/w',
    manufacturer: 'Win-Medicare Pvt. Ltd.',
    category: 'First Aid & Antiseptic',
    packSize: 'Tube of 20 g',
    strength: '5% w/w',
    dosageForm: 'Ointment',
    availability: 'in_stock',
    publicDescription: 'Topical microbicidal ointment for external use only.',
    hospitalDisclosure: { ptr: 94.0, ptc: 129.5 },
  },
  {
    name: 'Mupirocin Ointment 2% w/w',
    brandName: 'T-Bact Ointment',
    genericName: 'Mupirocin IP 2% w/w',
    manufacturer: 'GlaxoSmithKline Pharmaceuticals Ltd.',
    category: 'Dermatology',
    packSize: 'Tube of 5 g',
    strength: '2% w/w',
    dosageForm: 'Ointment',
    availability: 'in_stock',
    publicDescription: 'Topical antibacterial ointment. External use only.',
    hospitalDisclosure: { ptr: 98.4, ptc: 136.5 },
  },
  {
    name: 'Dextromethorphan, Phenylephrine & Chlorpheniramine Syrup',
    brandName: 'Ascoril D Plus',
    genericName: 'Dextromethorphan HBr + Phenylephrine HCl + CPM',
    manufacturer: 'Glenmark Pharmaceuticals Ltd.',
    category: 'Respiratory',
    packSize: 'Bottle of 100 mL',
    strength: '100 mL',
    dosageForm: 'Syrup',
    availability: 'limited',
    publicDescription: 'Oral cough syrup. Dispensed per pharmacist advice or prescription.',
    hospitalDisclosure: { ptr: 96.0, ptc: 133.2 },
  },
  {
    name: 'Telmisartan 40 mg',
    brandName: 'Telma 40',
    genericName: 'Telmisartan IP 40 mg',
    manufacturer: 'Glenmark Pharmaceuticals Ltd.',
    category: 'Cardiovascular',
    packSize: 'Strip of 30 tablets',
    strength: '40 mg',
    dosageForm: 'Tablet',
    availability: 'in_stock',
    publicDescription: 'Prescription-only oral tablets.',
    hospitalDisclosure: { ptr: 185.0, ptc: 256.8 },
  },
] as const;

async function clearDemoData() {
  const demoPharmacies = await Pharmacy.find({ isDemo: true }).select('_id').lean();
  if (!demoPharmacies.length) {
    console.log('No demo pharmacy records found.');
    return;
  }
  const ids = demoPharmacies.map((p) => p._id);
  const inIds = trusted({ $in: ids });
  await Promise.all([
    User.deleteMany({ pharmacy: inIds }),
    DrugLicence.deleteMany({ pharmacy: inIds }),
    Pharmacist.deleteMany({ pharmacy: inIds }),
    InventoryItem.deleteMany({ pharmacy: inIds }),
    ComplianceItem.deleteMany({ pharmacy: inIds }),
    MediaAsset.deleteMany({ pharmacy: inIds }),
    // Bypass Mongoose append-only hook directly on the MongoDB collection only for explicit demo cleanup.
    AuditLog.collection.deleteMany({ pharmacy: { $in: ids } }),
    Pharmacy.deleteMany({ _id: inIds }),
  ]);
  console.log(`Cleared ${ids.length} demonstration pharmacy record(s) and associated collections.`);
}

async function seedDemoData() {
  const existing = await Pharmacy.findOne({ slug: 'aarogya-medical-store' });
  if (existing) {
    console.log('Demo pharmacy "Aarogya Medical Store" already exists. Run `npm run seed:clear` first to re-seed.');
    return;
  }

  const now = new Date();
  const pharmacy = await Pharmacy.create({
    name: 'Aarogya Medical Store',
    slug: 'aarogya-medical-store',
    category: 'retail',
    categoryLabel: 'Retail Pharmacy',
    tagline: 'Neighbourhood retail pharmacy in Gomti Nagar, Lucknow — transparent credentials and current stock availability.',
    about:
      'Aarogya Medical Store is a fictional demonstration retail pharmacy set in Lucknow, Uttar Pradesh. This record illustrates how an independent pharmacy can publish its licensed premises information, registered pharmacist details, and regularly updated medicine availability through DawaiDesk without operating as an online store.',
    establishedYear: 2016,
    licenceHolderName: 'Rajesh Kumar Srivastava (Demo)',
    address: {
      line1: 'Shop No. 14, Ground Floor, Vivek Khand Market',
      line2: 'Near Patrakarpuram Crossing',
      locality: 'Gomti Nagar',
      city: 'Lucknow',
      district: 'Lucknow',
      state: 'Uttar Pradesh',
      pincode: '226010',
      country: 'India',
    },
    contact: {
      phone: '+91 98765 43210',
      alternatePhone: '+91 522 400 1234',
      email: 'care@aarogyamedical.example',
    },
    operatingHours: [
      { day: 'mon', open: '08:30', close: '21:30', closed: false },
      { day: 'tue', open: '08:30', close: '21:30', closed: false },
      { day: 'wed', open: '08:30', close: '21:30', closed: false },
      { day: 'thu', open: '08:30', close: '21:30', closed: false },
      { day: 'fri', open: '08:30', close: '21:30', closed: false },
      { day: 'sat', open: '08:30', close: '21:30', closed: false },
      { day: 'sun', open: '10:00', close: '14:00', closed: false },
    ],
    hoursNote: 'Closed on national gazetted holidays. Call ahead to confirm specific stock.',
    website: {
      publicUrl: process.env.PUBLIC_SITE_URL ?? 'http://localhost:3000',
    },
    map: {
      embedUrl: '',
      directionsUrl: 'https://www.google.com/maps/search/?api=1&query=Gomti+Nagar+Lucknow+Uttar+Pradesh+226010',
    },
    disclosure: {
      hospitalModeEnabled: false,
      showGenericName: true,
      showPtr: false,
      showPtc: false,
      publicNote: '',
    },
    inventoryReviewIntervalDays: 7,
    inventoryLastUpdatedAt: now,
    isDemo: true,
  });

  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 12);
  const owner = await User.create({
    pharmacy: pharmacy._id,
    name: 'Rajesh Kumar Srivastava',
    email: SEED_EMAIL.toLowerCase(),
    passwordHash,
    role: 'owner',
    isActive: true,
  });

  // Upload demo assets through the same storage service used by the app.
  let pharmacistPhotoId = null;
  try {
    const portraitPath = path.join(__dirname, 'seed-assets', 'pharmacist-demo.jpg');
    const portraitBuf = await readFile(portraitPath);
    const photoAsset = await storeMedia({
      buffer: portraitBuf,
      mimeType: 'image/jpeg',
      originalName: 'pharmacist-demo.jpg',
      purpose: 'pharmacist_photo',
      pharmacyId: pharmacy._id,
      userId: String(owner._id),
    });
    pharmacistPhotoId = photoAsset._id;
  } catch {
    // Portrait optional if seed-assets absent.
  }

  const licenceDocAsset = await storeMedia({
    buffer: buildSamplePdf('DEMO LICENCE FORM 20 - AAROGYA MEDICAL STORE'),
    mimeType: 'application/pdf',
    originalName: 'demo-form-20-licence.pdf',
    purpose: 'licence_document',
    pharmacyId: pharmacy._id,
    userId: String(owner._id),
  });

  const licenceDocAsset21 = await storeMedia({
    buffer: buildSamplePdf('DEMO LICENCE FORM 21 - AAROGYA MEDICAL STORE'),
    mimeType: 'application/pdf',
    originalName: 'demo-form-21-licence.pdf',
    purpose: 'licence_document',
    pharmacyId: pharmacy._id,
    userId: String(owner._id),
  });

  const pharmacistCertAsset = await storeMedia({
    buffer: buildSamplePdf('DEMO PHARMACIST REGISTRATION CERTIFICATE'),
    mimeType: 'application/pdf',
    originalName: 'demo-pharmacist-registration.pdf',
    purpose: 'pharmacist_document',
    pharmacyId: pharmacy._id,
    userId: String(owner._id),
  });

  const premisesAddress = 'Shop No. 14, Ground Floor, Vivek Khand Market, Gomti Nagar, Lucknow, Uttar Pradesh 226010';

  await DrugLicence.create([
    {
      pharmacy: pharmacy._id,
      licenceType: 'Form 20 (Retail Sale — Non-Schedule C/C1)',
      licenceNumber: 'DEMO-UP-LKO-20-0001',
      licenceHolderName: 'Rajesh Kumar Srivastava (Demo)',
      premisesAddress,
      issueDate: new Date('2023-04-01'),
      expiryDate: new Date('2028-03-31'),
      licensingAuthority: 'Assistant Commissioner (Drugs), Lucknow Division, UP FSDA (Fictional Demo Entry)',
      document: licenceDocAsset._id,
      verificationStatus: 'verified',
      verification: {
        reviewedBy: owner._id,
        reviewedAt: now,
        note: 'Fictional demonstration record marked verified for demo preview only.',
      },
      internalNotes: 'Sample demo licence record. Replace with actual Form 20 licence before production.',
      isPublished: true,
      createdBy: owner._id,
      updatedBy: owner._id,
    },
    {
      pharmacy: pharmacy._id,
      licenceType: 'Form 21 (Retail Sale — Schedule C & C1)',
      licenceNumber: 'DEMO-UP-LKO-21-0002',
      licenceHolderName: 'Rajesh Kumar Srivastava (Demo)',
      premisesAddress,
      issueDate: new Date('2023-04-01'),
      expiryDate: new Date('2028-03-31'),
      licensingAuthority: 'Assistant Commissioner (Drugs), Lucknow Division, UP FSDA (Fictional Demo Entry)',
      document: licenceDocAsset21._id,
      verificationStatus: 'verified',
      verification: {
        reviewedBy: owner._id,
        reviewedAt: now,
        note: 'Fictional demonstration record marked verified for demo preview only.',
      },
      internalNotes: 'Sample demo licence record. Replace with actual Form 21 licence before production.',
      isPublished: true,
      createdBy: owner._id,
      updatedBy: owner._id,
    },
  ]);

  await Pharmacist.create({
    pharmacy: pharmacy._id,
    fullName: 'Ananya Verma (Demo)',
    photo: pharmacistPhotoId,
    qualification: 'B.Pharm',
    registrationNumber: 'DEMO-UPPC-004182',
    stateCouncil: 'Uttar Pradesh Pharmacy Council (Fictional Demo Entry)',
    registrationStatus: 'active',
    registrationValidUntil: new Date('2028-12-31'),
    effectiveFrom: new Date('2021-06-01'),
    professionalSummary:
      'Registered pharmacist overseeing prescription verification, dispensing and medicine storage standards at the demonstration pharmacy. All credentials shown here are fictional sample data.',
    document: pharmacistCertAsset._id,
    verificationStatus: 'verified',
    verification: {
      reviewedBy: owner._id,
      reviewedAt: now,
      note: 'Fictional demonstration record — replace with real verified registration.',
    },
    consent: {
      publicDisplay: true,
      recordedAt: now,
      recordedBy: owner._id,
      method: 'Sample demonstration consent',
    },
    isPrimary: true,
    isPublished: true,
    internalNotes: 'Demo pharmacist record.',
    createdBy: owner._id,
    updatedBy: owner._id,
  });

  await InventoryItem.create(
    SAMPLE_MEDICINES.map((m) => ({
      ...m,
      pharmacy: pharmacy._id,
      isPublished: true,
      createdBy: owner._id,
      updatedBy: owner._id,
    })),
  );

  await ensureComplianceItems(pharmacy._id);

  await AuditLog.create({
    pharmacy: pharmacy._id,
    user: owner._id,
    userName: owner.name,
    userEmail: owner.email,
    userRole: owner.role,
    action: 'system.seeded',
    entity: 'pharmacy',
    entityId: String(pharmacy._id),
    summary: 'Initialised fictional demonstration pharmacy data for Aarogya Medical Store',
  });

  console.log('Seeded demonstration pharmacy: Aarogya Medical Store');
  console.log(`  Admin email:    ${SEED_EMAIL}`);
  console.log(`  Admin password: ${SEED_PASSWORD}`);
  console.log('  NOTE: Change the password and clear demo data (`npm run seed:clear`) before production.');
}

async function run() {
  await connectDatabase();
  try {
    if (process.argv.includes('--clear')) {
      await clearDemoData();
    } else {
      await seedDemoData();
    }
  } finally {
    await disconnectDatabase();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
