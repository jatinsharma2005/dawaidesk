# DawaiDesk (Phase 1)

**DawaiDesk** is a pharmacy digital-presence and information-management application built for a single pharmacy (Phase 1), structured cleanly so Phase 2 can evolve into a multi-pharmacy platform without rewriting the codebase.

It pairs a calm, editorial **public pharmacy website** with a secure, MongoDB-backed **administration dashboard**. Every approved update saved in the dashboard reflects automatically on the public site.

> **Information-Only Notice:** DawaiDesk is a public pharmacy information directory. It does **not** sell medicines online, accept orders, upload prescriptions, offer checkout/cart features, or provide medical advice. DawaiDesk is **not** government-approved or legally certified.

---

## Architecture

- **`apps/web`** — Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Radix UI primitives, Lucide icons, React Hook Form, Zod.
- **`apps/api`** — Node.js, Express, TypeScript, Mongoose (MongoDB), bcryptjs, JWT HTTP-only cookies, Multer (magic-byte file verification), Cloudinary or local disk storage, PapaParse, `read-excel-file`, QRCode, Helmet, rate limiting, Pino structured logging.
- **`docs/`** — [System architecture](docs/architecture.md) and [regulatory research notes](docs/compliance-sources.md).

---

## Implemented Features

### Public Pharmacy Website (`apps/web`)
- **Home (`/`)**: Pharmacy identity & header, editorial hero with authentic pharmacy photography, licensed premises ledger, registered pharmacist profile, selected medicine availability preview, public transparency statement, contact & operating hours, legal disclaimer footer.
- **About Pharmacy (`/about`)**: Background, establishment details, licence-holder summary, operating hours, and conditional hospital disclosure note.
- **Registered Pharmacist (`/pharmacist`)**: Publicly consented & verified pharmacist credentials, qualification, registration number, State Pharmacy Council, registration status, and clear internal verification wording.
- **Medicine Inventory (`/inventory`)**: Live search by medicine name, brand, generic salt or manufacturer; filter by category & availability (`In Stock`, `Limited Availability`, `Out of Stock`); sort by A–Z or recently updated; desktop table + mobile cards; mandatory public disclaimer; conditional hospital disclosure columns (Generic, PTR, PTC) only when hospital mode is enabled.
- **Compliance Information (`/compliance`)**: Published drug licences, supervision & stock review summary, and disclosure framework clearly distinguishing items awaiting legal verification.
- **Contact (`/contact`)**: Full address, phone, email, 7-day operating hours, and Google Maps embed / directions integration.
- **SEO**: Dynamic metadata, Open Graph tags, `sitemap.xml`, `robots.txt` (disallowing `/admin`).

### Administration Dashboard (`/admin`)
- **Authentication (`/admin/login`)**: Email/password sign-in, bcrypt hashing, HTTP-only `SameSite=Lax` JWT session cookie, failed-login lockout, token-version invalidation on password change, RBAC (`owner`, `admin`, `staff`).
- **Overview (`/admin`)**: Information completion score & missing fields list, inventory counts by status, last stock update & profile update timestamps, compliance summary, live notifications, recent audit activity.
- **Pharmacy Profile (`/admin/profile`)**: Edit name, category (`Retail`, `Hospital`, `Other`), address, contact, 7-day operating hours, licence-holder name, upload logo & private supporting documents.
- **Drug Licence (`/admin/licence`)**: Manage licences, upload/replace/preview/download private licence scans, separate verification states (`not_submitted` → `document_uploaded` → `pending_verification` → `verified` / `rejected`), owner-only verification, publication gating.
- **Pharmacist (`/admin/pharmacist`)**: Manage pharmacist profiles, photograph & private certificate upload/preview/download, explicit public display consent workflow, owner verification, publication gating.
- **Inventory (`/admin/inventory`)**: Full CRUD, search & filter (category, manufacturer, availability, visibility), quick availability & publish toggles, optional hospital PTR/PTC fields, strictly private internal purchase cost/supplier fields.
- **Bulk Import (`/admin/inventory/import`)**: Upload `.csv` or `.xlsx`, automatic & editable column mapping, row-by-row validation preview flagging invalid & duplicate records, choose skip or update for existing medicines, confirm import, downloadable CSV error report & sample template.
- **QR Code (`/admin/qr-code`)**: Generate QR code for the configured public URL (no hardcoded placeholders), live preview, download PNG & SVG, copy URL, clean print layout for billing counter display.
- **Compliance (`/admin/compliance`)**: Configurable checklist distinguishing *Legally Required*, *Conditionally Required*, *Recommended*, and *Pending Legal Verification*; auto-evaluated checks with missing item links; manual checks with review dates; owner-editable legal reference metadata.
- **Audit History (`/admin/audit-logs`)**: Paginated, filterable, immutable append-only log of sign-ins, edits, imports, QR generation and publication changes.
- **Settings (`/admin/settings`)**: Public website URL, Google Maps embed & directions URL, inventory review cadence, category-gated Hospital Pharmacy disclosure controls, password change, and owner-only administrator account management.

---

## Database Schema Overview (MongoDB / Mongoose)

All collections carry a `pharmacy` reference and compound indexes for Phase 2 multi-pharmacy evolution:

1. **`users`** — Admin accounts (`name`, `email`, `passwordHash`, `role`, `isActive`, `failedLoginAttempts`, `lockUntil`, `tokenVersion`).
2. **`pharmacies`** — Pharmacy profile, address, contact, operating hours, logo/documents refs, website/map URLs, hospital disclosure flags, inventory timestamps, QR metadata, `isDemo`.
3. **`druglicences`** — Licence type/number/holder/premises, issue/expiry dates, private `document` ref, `verificationStatus`, `verification`, private `internalNotes`, `isPublished`.
4. **`pharmacists`** — Full name, public `photo` ref, qualification, registration number, State Pharmacy Council, status/dates, private `document` ref, `consent`, `verificationStatus`, `isPrimary`, `isPublished`.
5. **`inventory`** — Medicine details, `availability`, `isPublished`, optional `hospitalDisclosure` (`ptr`, `ptc`), private `internal` (`purchaseCost`, `supplier`, `notes`), unique `dedupeKey`.
6. **`complianceitems`** — Checklist key, title, `requirementLevel`, `proposedLevel`, `sourceVerification`, `legalReference`, `appliesTo`, `autoCheck`, `manualStatus`, `lastReviewedAt`.
7. **`auditlogs`** — Append-only records (`user`, actor snapshot, `action`, `entity`, `entityId`, `summary`, `changes`, `ip`, `createdAt`); Mongoose hooks block updates and deletes.
8. **`mediaassets`** — File metadata (`purpose`, `visibility: 'public' | 'private'`, `storageProvider`, `storageKey`, `mimeType`, `size`, SHA-256 `checksum`).

---

## API Endpoint Documentation

All responses use `{ success: true, data, meta? }` or `{ success: false, error: { code, message, details? } }`.

| Area | Method & Path | Access | Purpose |
|---|---|---|---|
| Health | `GET /api/health` | Public | API & MongoDB health check |
| Auth | `POST /api/auth/login` | Public (rate-limited) | Sign in & set HTTP-only session cookie |
| Auth | `POST /api/auth/logout` | Authenticated | Clear session cookie & log audit entry |
| Auth | `GET /api/auth/me` | Authenticated | Current user & permission list |
| Auth | `PUT /api/auth/password` | Authenticated | Change password & revoke other sessions |
| Users | `GET/POST/PUT /api/admin/users[/:id]` | Owner | Manage administrator accounts |
| Pharmacy | `GET /api/pharmacy` | Public | Public pharmacy profile, published licences, pharmacists & stock preview |
| Pharmacy | `GET /api/admin/pharmacy` | Authenticated | Full admin pharmacy record including private docs |
| Pharmacy | `PUT /api/pharmacy` | Owner / Admin | Update pharmacy profile |
| Settings | `PUT /api/admin/settings` | Owner / Admin | Update public URL, maps, review interval, hospital disclosure settings |
| Overview | `GET /api/admin/overview` | Authenticated | Dashboard metrics, completion, alerts, recent activity |
| Licence | `GET /api/licence` | Public | Published licences (no private scans or notes) |
| Licence | `GET /api/admin/licence` | Authenticated | All licences with private document refs |
| Licence | `POST/PUT/DELETE /api/licence[/:id]` | Owner / Admin | Create, update, delete licence |
| Licence | `POST /api/licence/:id/verification` | Admin (submit) / Owner (verify/reject) | Verification workflow transitions |
| Licence | `PUT /api/licence/:id/publish` | Owner / Admin | Publish/unpublish (requires `verified` status) |
| Pharmacist | `GET /api/pharmacist` | Public | Published pharmacists (public fields only) |
| Pharmacist | `GET /api/admin/pharmacist` | Authenticated | All pharmacist records |
| Pharmacist | `POST/PUT/DELETE /api/pharmacist[/:id]` | Owner / Admin | Create, update, delete pharmacist |
| Pharmacist | `PUT /api/pharmacist/:id/consent` | Owner / Admin | Record or withdraw public display consent |
| Pharmacist | `POST /api/pharmacist/:id/verification` | Admin / Owner | Verification workflow transitions |
| Pharmacist | `PUT /api/pharmacist/:id/publish` | Owner / Admin | Publish/unpublish (requires verified + consent) |
| Inventory | `GET /api/inventory[/:id]` | Public | Search, filter & paginate published medicines |
| Inventory | `GET /api/admin/inventory[/:id]` | Authenticated | Full admin inventory list including unpublished & internal fields |
| Inventory | `POST/PUT/DELETE /api/inventory[/:id]` | Owner / Admin / Staff | Create, update, delete medicine |
| Import | `POST /api/inventory/import/preview` | Owner / Admin / Staff | Parse & validate CSV/XLSX upload |
| Import | `POST /api/inventory/import/confirm` | Owner / Admin / Staff | Commit validated import rows |
| Compliance | `GET /api/public/compliance` | Public | Public regulatory disclosure summary |
| Compliance | `GET /api/compliance` | Authenticated | Full evaluated compliance checklist |
| Compliance | `PUT /api/compliance/:id` | Admin (status/notes) / Owner (legal config) | Update compliance item |
| Audit | `GET /api/audit-logs` | Owner / Admin | Filterable, paginated immutable audit log |
| QR | `GET /api/qr`, `POST /api/qr/generate` | Authenticated | Preview & generate PNG/SVG QR code |
| Media | `GET /api/media/:id` | Public | Serve strictly `public` assets (logo, pharmacist photo) |
| Media | `POST/GET /api/admin/media[/:id]` | Authenticated | Upload assets (magic-byte checked) & stream/download private docs |

---

## Environment Setup & Run Instructions

### Prerequisites
- Node.js `>= 20.11` and npm
- MongoDB `>= 5.0` running locally (`mongodb://127.0.0.1:27017`) or MongoDB Atlas URI

### 1. Install dependencies
```bash
cd dawaidesk
npm install
```

### 2. Configure environment files
Copy the examples and update secrets before production:
```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```
Generate a strong production `JWT_SECRET`:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```
To use Cloudinary instead of local disk storage, set `STORAGE_DRIVER=cloudinary` and provide `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in `apps/api/.env`.

### 3. Seed demonstration data (optional for development)
```bash
npm run seed
```
This creates the clearly-labelled fictional demonstration pharmacy **Aarogya Medical Store** (Lucknow, UP), sample licences, sample pharmacist, 16 sample medicines, and default compliance items.

**Remove demo data before production:**
```bash
npm run seed:clear
```

### 4. Demo Login Credentials (Development Only)
- **URL:** `http://localhost:3000/admin/login`
- **Email:** `owner@aarogyamedical.example`
- **Password:** `ChangeMe!2026`

> **Security Warning:** Change this password immediately via `/admin/settings` and remove demo records (`npm run seed:clear`) before deploying.

### 5. Run in development
Open two terminals (with MongoDB running):
```bash
# Terminal 1 — Express API (port 4000)
npm run dev:api

# Terminal 2 — Next.js Web (port 3000)
npm run dev:web
```

### 6. Build, typecheck, lint & test
```bash
npm run typecheck
npm run lint
npm run build
npm test
```

---

## Production-Readiness Checklist
- Configure HTTPS termination (reverse proxy / load balancer) and set `NODE_ENV=production` & `COOKIE_SECURE=true`.
- Set a unique 48-byte `JWT_SECRET` and exact production `CORS_ORIGINS` and `PUBLIC_SITE_URL`.
- Switch `STORAGE_DRIVER=cloudinary` (or mount persistent volume for `STORAGE_DIR`) so uploaded files survive container restarts.
- Run `npm run seed:clear`, create real owner credentials, and obtain & verify the official signed UP FSDA directions before marking compliance items legally verified.
- Enable automated MongoDB backups and centralised log forwarding for Pino JSON logs.
