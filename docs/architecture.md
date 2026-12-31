# DawaiDesk — System Architecture (Phase 1 & Phase 2 Readiness)

## Monorepo Layout

```
dawaidesk/
├── apps/
│   ├── api/                 # Express + TypeScript + Mongoose REST API (port 4000)
│   │   ├── src/
│   │   │   ├── config/      # Environment validation (Zod), DB connection, RBAC, compliance defs
│   │   │   ├── controllers/ # HTTP handlers per domain
│   │   │   ├── middleware/  # JWT cookie auth, RBAC, Zod validation, rate limits, multer + magic bytes
│   │   │   ├── models/      # Mongoose schemas (8 collections)
│   │   │   ├── routes/      # REST route definitions
│   │   │   ├── scripts/     # Development seed & clear script
│   │   │   ├── services/    # Tenant resolver, storage drivers (local/Cloudinary), compliance, import, QR, audit
│   │   │   ├── types/       # Express request augmentation
│   │   │   ├── utils/       # ApiError, response envelope, sanitization, logger
│   │   │   └── validators/  # Zod schemas per resource
│   │   └── tests/           # Vitest + Supertest API integration suite
│   └── web/                 # Next.js 15 App Router + React + Tailwind (port 3000)
│       ├── public/images/   # Editorial photography assets
│       └── src/
│           ├── app/
│           │   ├── (public)/# Home, About, Pharmacist, Inventory, Compliance, Contact
│           │   └── admin/   # Login, Overview, Profile, Licence, Pharmacist, Inventory, Import, QR, Compliance, Audit, Settings
│           ├── components/  # Editorial UI primitives, PublicHeader/Footer, AdminShell
│           ├── features/    # Interactive client modules (InventoryDirectory)
│           ├── hooks/       # AuthProvider & useAuth
│           ├── lib/         # Formatters, constants, className helpers
│           ├── services/    # Client fetch wrapper + Server Component API fetchers
│           └── types/       # Shared API response DTOs
└── docs/
    ├── architecture.md
    └── compliance-sources.md
```

## Key Architectural Decisions

1. **Same-Origin API Proxy via Next.js Rewrites**: Browser calls to `/api/*` are proxied by Next.js to the Express backend (`API_INTERNAL_URL`). This allows `HttpOnly; SameSite=Lax` session cookies to work cleanly without third-party cookie issues, while keeping `apps/api` and `apps/web` independently deployable.
2. **Strict Public Allow-List Serializers (`serializers.ts`)**: Public endpoints never return raw Mongoose documents. Sensitive data (private licence scans, pharmacist certificates, `internalNotes`, `purchaseCost`, `supplier`, user accounts) is stripped by allow-list serializers and blocked at the media route layer (`visibility: 'public' | 'private'`).
3. **Append-Only Audit Trail**: `AuditLog` attaches Mongoose hooks rejecting all update/delete mutations through the ODM, preserving historical accountability even against admin accounts.
4. **Magic-Byte File Verification & Pluggable Storage**: Uploaded images and PDFs are validated by inspecting file magic bytes (never trusting browser MIME headers) and stored via an abstracted `StorageDriver` supporting local disk (default, never statically exposed) or Cloudinary (`authenticated` delivery type with short-lived signed URLs for private documents).
5. **Phase 2 Multi-Tenant SaaS Readiness (Without Building SaaS Yet)**: Every MongoDB collection already carries a `pharmacy` foreign key and compound indexes (`{ pharmacy, ... }`). Admin requests scope strictly to `req.user.pharmacyId`, and public requests resolve through a single helper (`getPublicPharmacy()`). Upgrading to multi-pharmacy SaaS in Phase 2 requires changing only tenant resolution (e.g. by subdomain/slug), not rewriting models or endpoints.
