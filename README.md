# ElectionDeck

Role-based constituency field-intelligence platform (`Vidhan Sabha → Block → Gram Panchayat → Booth`) with OTP-verified authentication, strict scope isolation, and server-side Booth Head PII redaction for Ministers.

See **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** for full architecture diagrams, ER schema, RBAC access matrix, security checklist, and ADRs.

## Quick Start

```bash
pnpm install
pnpm db:push
pnpm db:seed
pnpm dev
```

Open `http://localhost:3000`.

## Seeded Test Accounts (Dev Mode OTP Preview Enabled)

| Role | Email | Mobile | Scope |
|---|---|---|---|
| **Admin** | `admin@electiondeck.in` | `+919800000001` | Full access (all Vidhan Sabhas, Users, Hierarchy, Audit, Branding) |
| **Minister** | `minister@electiondeck.in` | `+919800000002` | AC-37 Rampur Sadar (read-only; **Booth Head PII redacted**) |
| **Block Head (North)** | `bh.north@electiondeck.in` | `+919800000003` | 3 GPs in Rampur North (edit intelligence + booth heads) |
| **Block Head (South)** | `bh.south@electiondeck.in` | `+919800000004` | 3 GPs in Rampur South (edit intelligence + booth heads) |

## Added Production Capabilities

- **Bilingual UI (`EN / हिं`)**: Instant sidebar toggle for navigation, KPIs, and field-form tabs (`src/lib/i18n.ts`).
- **Offline Field Drafts**: Block Heads editing Gram Panchayats get automatic `localStorage` draft saving with offline banner & discard controls.
- **Ground Issue Evidence Photos**: Validated JPEG/PNG/WebP uploads (magic-byte checked, max 3 MB, UUID filenames) via `/api/uploads`.
- **Admin CSV Bulk Importer**: `/admin/import` with downloadable templates to upsert Gram Panchayats and polling booths.
- **Production OTP Adapters**: [otp-providers.ts](src/lib/otp-providers.ts) supports `dev`, `msg91` (India DLT SMS), and `resend` (Email).
- **Docker + PostgreSQL**: Run `docker compose up --build` after updating `provider = "postgresql"` in `prisma/schema.prisma`.

## Verification

```bash
pnpm verify:rbac
pnpm build
```

## Production Checklist

1. Switch `prisma/schema.prisma` datasource provider from `sqlite` to `postgresql` and point `DATABASE_URL` to managed PostgreSQL.
2. Set a 64-character CSPRNG `AUTH_SECRET`.
3. Set `OTP_PROVIDER` to your production gateway (`msg91` / `twilio` + `resend` / `ses`) and disable `devOtp` preview (automatically disabled when `NODE_ENV=production` and `OTP_PROVIDER !== "dev"`).
4. Serve over HTTPS so `ed_session` sets the `Secure` flag.
