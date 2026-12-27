# ElectionDeck — Solution Architecture & Security Specification

> **Role-based constituency intelligence & ground-operations platform** built for strict hierarchical data isolation (`Vidhan Sabha → Block → Gram Panchayat → Booth`), verified OTP login, and server-enforced field-level privacy.

---

## 1. Executive Summary

ElectionDeck enables political campaign leadership and field organizations to capture, track, and act on hyper-local Gram Panchayat intelligence — **caste dynamics, ground issues, rapport, candidate problems, public opinions, sentiment trends, and booth-head coverage** — while guaranteeing that each role sees *only* what it is authorized to see.

### Core Architectural Guarantees
| Guarantee | Enforcement Mechanism |
|---|---|
| **Verified identity only** | Passwordless OTP login via verified **Mobile number** or **Email**. OTPs are cryptographically generated, SHA-256 hashed at rest, expire in 5 minutes, single-use, and attempt-limited. |
| **Zero cross-block leakage** | Block Heads can read/write **only** Gram Panchayats explicitly assigned to them in `UserGramPanchayatAssignment`. Enforced in server-side query builders (`scopeWhereClause`), never in UI filters. |
| **Minister privacy wall (Field-level PII redaction)** | Ministers read **only** their assigned Vidhan Sabha(s) and **never receive Booth Head identity data** (`name`, `phone`, `email`, `id`). Prisma `select` projections omit those columns before serialization — nothing reaches the network or browser memory. |
| **Tamper-evident accountability** | Every intelligence update, booth-head assignment, user change, and branding update writes an immutable `AuditLog` entry capturing actor, role, entity, action, and timestamp. |
| **Subtle, configurable party identity** | Single semantic CSS token (`--accent`) + optional subtle emblem image stored in `AppSetting`, editable by Admin without redeploying. |

---

## 2. System Architecture Diagram

```mermaid
flowchart TB
    subgraph Clients["Client Layer (Responsive Web)"]
        BH["Block Head<br/>(Mobile / Laptop Field Ops)"]
        MN["Minister<br/>(Executive Briefing)"]
        AD["Admin<br/>(HQ Control & Settings)"]
    end

    subgraph App["Next.js App Router (Full-Stack Server)"]
        MW["Middleware / Edge Gate<br/>(Session cookie check + Security headers)"]
        RSC["Server Components<br/>(Initial SSR data with role projection)"]
        API["REST API Route Handlers<br/>(/api/auth, /api/gps, /api/booths, /api/admin, /api/settings)"]

        subgraph Security["Authorization & Domain Layer (src/lib/)"]
            AUTH["Auth & OTP Service<br/>(HMAC hash, TTL, rate-limit, opaque DB session)"]
            VAL["Zod Validation<br/>(Strict input schemas)"]
            RBAC["RBAC & Scope Guard<br/>(requireSession, assertGpAccess, assertAdmin)"]
            PROJ["Role Projection Layer<br/>(Strips Booth Head PII for Minister)"]
            AUDIT["Audit & Snapshot Logger"]
        end
    end

    subgraph External["External Providers (Adapter Pattern)"]
        SMS["SMS Gateway Adapter<br/>(Dev Banner / MSG91 / Twilio)"]
        MAIL["Email Gateway Adapter<br/>(Dev Banner / Resend / SES)"]
    end

    subgraph Data["Data Layer"]
        DB[("Prisma ORM<br/>SQLite (Dev) → PostgreSQL (Prod)")]
    end

    BH & MN & AD -->|HTTPS + HttpOnly Cookie| MW
    MW --> RSC & API
    RSC --> RBAC
    API --> VAL --> RBAC
    API --> AUTH
    AUTH --> SMS & MAIL
    RBAC --> PROJ --> DB
    API --> AUDIT --> DB
    AUTH --> DB
```

---

## 3. Role × Resource × Field Access Matrix

| Capability / Field | Admin | Minister | Block Head |
|---|---|---|---|
| **Scope** | Entire platform | Assigned Vidhan Sabha(s) only | Assigned Gram Panchayat(s) only |
| **Login method** | Verified Mobile/Email OTP | Verified Mobile/Email OTP | Verified Mobile/Email OTP |
| **Vidhan Sabhas & Blocks (Read)** | All | Assigned VS + child Blocks | Own parent VS & Block names only |
| **Vidhan Sabhas & Blocks (Write)** | Full CRUD | None (`403`) | None (`403`) |
| **Gram Panchayats (List / Read)** | All | All within assigned VS | Assigned GPs only (`403`/`404` for others) |
| **Caste Dynamics (Read / Write)** | Read & Write | Read-only | Read & Write (assigned GPs) |
| **Ground Issues (Read / Write)** | Read & Write | Read-only | Read & Write (assigned GPs) |
| **Rapport & Candidate Problems** | Read & Write | Read-only | Read & Write (assigned GPs) |
| **Opinions, Sentiment & History** | Read & Write | Read-only | Read & Write (assigned GPs) |
| **Booth Count & Coverage Metrics** | Read (all) | Read (assigned VS aggregates) | Read (assigned GPs) |
| **Booth Metadata (`number`, `name`, `totalVoters`, `isAssigned`)** | Read & Write | **Read-only** | Read & Write (assigned GPs) |
| **Booth Head PII (`fullName`, `phone`, `email`, `notes`)** | Read & Write | **DENIED (omitted from DB query & API JSON)** | Read & Write (assigned GPs) |
| **Users & GP/VS Assignments** | Full CRUD | None (`403`) | None (`403`) |
| **Audit Logs** | Read-only (all) | None (`403`) | Own GP activity only (optional) |
| **Party Branding Settings** | Read & Write | Read (applied theme) | Read (applied theme) |

---

## 4. Entity Relationship Diagram

```mermaid
erDiagram
    AppSetting {
        string id PK
        string partyName
        string partyShortName
        string slogan
        string accentPreset
        string accentHex
        string logoUrl
        datetime updatedAt
    }

    User {
        string id PK
        string fullName
        string email UK
        string phone UK
        enum role "ADMIN | MINISTER | BLOCK_HEAD"
        boolean isVerified
        boolean isActive
        datetime lastLoginAt
        datetime createdAt
    }

    OtpChallenge {
        string id PK
        string identifier "email or E.164 phone"
        string channel "EMAIL | PHONE"
        string codeHash "SHA-256 salted hash"
        int attempts
        datetime expiresAt
        datetime consumedAt
        datetime createdAt
    }

    Session {
        string id PK
        string tokenHash UK "SHA-256 of cookie token"
        string userId FK
        datetime expiresAt
        string ipAddress
        string userAgent
        datetime createdAt
    }

    VidhanSabha {
        string id PK
        string code UK "e.g. AC-37"
        string name
        string district
        string state
        int totalVoters
    }

    Block {
        string id PK
        string vidhanSabhaId FK
        string name
        string code
    }

    GramPanchayat {
        string id PK
        string blockId FK
        string name
        string code
        int population
        int estimatedVoters
        int rapportScore "1-5"
        string rapportNotes
        string candidateProblems
        string publicOpinions
        enum sentiment "POSITIVE | LEANING_POSITIVE | NEUTRAL | MIXED | NEGATIVE"
        int sentimentScore "0-100"
        datetime lastUpdatedAt
        string lastUpdatedById FK
    }

    Booth {
        string id PK
        string gramPanchayatId FK
        int boothNumber
        string boothName
        int totalVoters
        string sensitivity "NORMAL | SENSITIVE | KEY"
        string headFullName "REDACTED for MINISTER"
        string headPhone "REDACTED for MINISTER"
        string headEmail "REDACTED for MINISTER"
        enum headStatus "ASSIGNED | VACANT | INACTIVE"
        string headNotes "REDACTED for MINISTER"
        datetime headAssignedAt
    }

    CasteEntry {
        string id PK
        string gramPanchayatId FK
        string communityName
        float estimatedSharePct
        enum leaning "FAVORABLE | SWING | NEUTRAL | UNFAVORABLE"
        string notes
        datetime updatedAt
    }

    GroundIssue {
        string id PK
        string gramPanchayatId FK
        string category
        string title
        string description
        enum severity "LOW | MEDIUM | HIGH | CRITICAL"
        enum status "OPEN | IN_PROGRESS | RESOLVED"
        string reportedById FK
        datetime createdAt
        datetime updatedAt
    }

    GpSentimentSnapshot {
        string id PK
        string gramPanchayatId FK
        int sentimentScore
        int rapportScore
        enum sentiment
        string summaryNote
        string recordedById FK
        datetime recordedAt
    }

    UserVidhanSabhaAssignment {
        string id PK
        string userId FK
        string vidhanSabhaId FK
    }

    UserGramPanchayatAssignment {
        string id PK
        string userId FK
        string gramPanchayatId FK
    }

    AuditLog {
        string id PK
        string actorId FK
        string actorRole
        string action
        string entityType
        string entityId
        string gramPanchayatId
        string summary
        datetime createdAt
    }

    User ||--o{ Session : has
    User ||--o{ UserVidhanSabhaAssignment : "minister scope"
    VidhanSabha ||--o{ UserVidhanSabhaAssignment : grants
    User ||--o{ UserGramPanchayatAssignment : "block head scope"
    GramPanchayat ||--o{ UserGramPanchayatAssignment : assigns

    VidhanSabha ||--o{ Block : contains
    Block ||--o{ GramPanchayat : contains
    GramPanchayat ||--o{ Booth : contains
    GramPanchayat ||--o{ CasteEntry : profiles
    GramPanchayat ||--o{ GroundIssue : tracks
    GramPanchayat ||--o{ GpSentimentSnapshot : logs
    User ||--o{ AuditLog : performs
```

> **Design Note — Multi-GP Block Head Support:**
> Assigning Block Heads via `UserGramPanchayatAssignment` (many-to-many) directly models real constituencies where one Block Head may handle 1 GP, another may handle 8 GPs, or two coordinators split a large block. Every scope check derives authorized GP IDs straight from this join table.

---

## 5. Authentication & OTP Flow

```mermaid
sequenceDiagram
    actor U as User (Mobile or Email)
    participant UI as Login UI
    participant API as /api/auth/request-otp & /verify-otp
    participant DB as Database (Prisma)
    participant GW as SMS / Email Provider

    U->>UI: Enter registered email or mobile
    UI->>API: POST /api/auth/request-otp { identifier }
    API->>DB: Lookup active, verified User
    Note over API: Enforce per-identifier cooldown &<br/>max 5 requests / 15 min
    alt User exists & active
        API->>API: Generate CSPRNG 6-digit OTP
        API->>DB: Store SHA-256(pepper + id + code), TTL = 5 min
        API->>GW: Dispatch OTP (in dev: returned as previewOtp)
    else Unknown / inactive
        Note over API: Return uniform 200 response<br/>(prevents user enumeration)
    end
    API-->>UI: 200 { sent: true, maskedTarget, devOtp? }

    U->>UI: Enter 6-digit OTP
    UI->>API: POST /api/auth/verify-otp { identifier, code }
    API->>DB: Load latest unconsumed, unexpired challenge
    API->>API: Constant-time hash compare (timingSafeEqual)
    alt Valid OTP & attempts < 5
        API->>DB: Mark challenge consumed, mark user isVerified=true
        API->>DB: Create Session (SHA-256 of 32-byte random token, 7d TTL)
        API->>DB: Log AuditLog (AUTH_LOGIN)
        API-->>UI: 200 Set-Cookie: ed_session (HttpOnly, SameSite=Lax, Secure in prod)
    else Invalid
        API->>DB: Increment challenge attempts
        API-->>UI: 401 { error: "Invalid or expired code" }
    end
```

---

## 6. Field-Level Privacy Enforcement Flow (Minister Redaction)

```mermaid
flowchart LR
    REQ["GET /api/gps/:id"] --> AUTH["requireSession()"]
    AUTH --> SCOPE{"Role Scope Check"}
    SCOPE -->|ADMIN| FULL_Q["Prisma select: full GP + Booths<br/>(includes headFullName, headPhone, headEmail)"]
    SCOPE -->|BLOCK_HEAD| BH_CHECK{"id in assignedGpIds?"}
    BH_CHECK -->|No| E403["403 Forbidden"]
    BH_CHECK -->|Yes| FULL_Q
    SCOPE -->|MINISTER| MN_CHECK{"GP.block.vidhanSabhaId<br/>in assignedVsIds?"}
    MN_CHECK -->|No| E403
    MN_CHECK -->|Yes| REDACT_Q["Prisma select: GP + Booths<br/>(OMITS headFullName, headPhone,<br/>headEmail, headNotes; returns<br/>isAssigned boolean + counts only)"]
    FULL_Q --> RES["JSON Response"]
    REDACT_Q --> RES
```

**Why this matters:** Even if someone inspects DevTools, curls the API directly, or scrapes Next.js Flight payloads (`__next_f`), Booth Head identity fields **never leave the database process** for a Minister session.

---

## 7. API Surface

| Method | Endpoint | Allowed Roles | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/request-otp` | Public | Issue 6-digit OTP to registered phone or email |
| `POST` | `/api/auth/verify-otp` | Public | Verify OTP, set `HttpOnly` session cookie |
| `POST` | `/api/auth/logout` | Authenticated | Delete DB session & clear cookie |
| `GET` | `/api/auth/me` | Authenticated | Current user profile + authorized scope summary |
| `GET` | `/api/dashboard` | Authenticated | Role-scoped overview metrics, charts, recent updates |
| `GET` | `/api/gps` | Authenticated | Role-scoped GP list with aggregate booth counts & filters |
| `GET` | `/api/gps/[id]` | Scoped | Detailed GP intelligence (Minister receives zero Booth Head PII) |
| `PATCH` | `/api/gps/[id]` | Admin, assigned Block Head | Update rapport, candidate problems, opinions, sentiment (+ snapshot) |
| `POST` | `/api/gps/[id]/castes` | Admin, assigned Block Head | Add caste dynamic entry |
| `PATCH` / `DELETE` | `/api/castes/[id]` | Admin, assigned Block Head | Update or delete caste dynamic entry |
| `POST` | `/api/gps/[id]/issues` | Admin, assigned Block Head | Create ground issue |
| `PATCH` / `DELETE` | `/api/issues/[id]` | Admin, assigned Block Head | Update or resolve/delete ground issue |
| `POST` | `/api/gps/[id]/booths` | Admin | Create new polling booth under GP |
| `PATCH` | `/api/booths/[id]` | Admin, assigned Block Head | Assign/update/unassign Booth Head or booth metadata |
| `GET` / `POST` | `/api/admin/users` | Admin | List or provision users & role assignments |
| `PATCH` | `/api/admin/users/[id]` | Admin | Toggle active/verified state, role, or VS/GP assignments |
| `GET` / `POST` | `/api/admin/hierarchy` | Admin | Manage Vidhan Sabhas, Blocks, and Gram Panchayats |
| `GET` | `/api/admin/audit` | Admin | Filterable audit log feed |
| `GET` | `/api/settings` | Public (non-sensitive theme) | Read subtle party name, slogan, accent, logo |
| `PATCH` | `/api/settings` | Admin | Update party branding & accent color |

---

## 8. Security Checklist (OWASP Aligned)

- **Broken Access Control (A01):** Deny-by-default. Every route handler calls `requireSession()` and derives `where` clauses from server-verified assignments. Cross-scope ID lookups return `403` (or `404`).
- **Cryptographic Failures (A02):** OTPs and session tokens are hashed with SHA-256 + server pepper (`AUTH_SECRET`). Comparisons use `crypto.timingSafeEqual`. Cookies set `HttpOnly`, `SameSite=Lax`, and `Secure` in production.
- **Injection (A03):** Parameterized Prisma queries only; zero raw string SQL concatenation. React escapes rendered strings by default. Logo URL validated strictly to `http(s)` or local `/` paths.
- **Insecure Design (A04):** No self-registration; Admin provisions accounts. Uniform OTP request responses prevent phone/email enumeration. Single-use OTPs expire in 5 minutes and lock after 5 failed attempts.
- **Rate Limiting & Abuse:** In-memory sliding-window throttle on `/api/auth/request-otp` (production: back with Redis/Upstash).
- **Security Misconfiguration (A05):** Strict HTTP headers in `next.config.ts` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`).
- **Logging & Monitoring (A09):** Immutable `AuditLog` records login, GP intelligence edits, booth-head assignments, user/assignment mutations, and settings changes — without ever logging raw OTPs in production.

---

## 9. Key Architecture Decision Records (ADRs)

| ADR | Decision | Rationale | Production Evolution Path |
|---|---|---|---|
| **ADR-01** | **Next.js App Router (Full-Stack)** | Single repo, shared Zod/TS types, zero CORS complexity, RSC keeps Minister PII off the client bundle effortlessly. | Deploy to Node/Docker or Vercel + managed Postgres. |
| **ADR-02** | **Prisma ORM + SQLite (Dev)** | Zero external database daemon required to run and verify locally; schema-first migrations. | Change `provider = "postgresql"` in `schema.prisma`, set `DATABASE_URL`, run `prisma migrate deploy`. |
| **ADR-03** | **DB-Backed Opaque Sessions (vs stateless JWT)** | Instant server-side revocation when a Block Head is deactivated or reassigned mid-campaign; smaller cookies. | Keep in Postgres or add Redis read-through cache at >50k DAU. |
| **ADR-04** | **Pluggable OTP Gateway (`dev` banner → SMS/Email)** | Lets teams verify real end-to-end OTP flow immediately without buying SMS credits first. | Swap `sendOtp()` implementation to MSG91/Twilio (India DLT-compliant) + Resend/SES; remove `devOtp` response whenever `NODE_ENV === "production"`. |
| **ADR-05** | **Explicit `UserGramPanchayatAssignment` join table** | Handles 1-GP, multi-GP, or shared-block coordinator patterns cleanly without rigid 1:1 Block Head assumptions. | Supports future `Sub-Block / Sector / Mandal` tier seamlessly. |

---

## 10. Suggested Next-Phase Enhancements

1. **Bilingual Field Mode (Hindi / English)** toggle for Block Heads using mobile devices in rural areas.
2. **Offline Draft Queue (PWA)** using IndexedDB so Block Heads can record field notes in low-signal villages and sync automatically.
3. **CSV / Excel Importer** for bulk-loading Vidhan Sabha, Block, GP, and Election Commission polling booth rolls.
4. **Automated WhatsApp / Email Weekly Briefings** summarizing sentiment shifts and critical open issues for the Minister (redacted of Booth Head PII).
5. **India DLT-Registered SMS Gateway** (MSG91 / Fast2SMS / Twilio) + production PostgreSQL deployment via Docker Compose.
