# ROMA — Roadmap

Source of truth: `docs/PRD.md` §25. One phase at a time; no phase starts without
owner approval.

## Phase 1 — Project foundation ✅

- [x] npm workspaces monorepo (`backend/`, `frontend/`, `docs/`)
- [x] Strict TypeScript configuration (backend + frontend)
- [x] Express 5 application with modular folder structure
- [x] Zod-validated environment (crashes on invalid config)
- [x] MongoDB connection module (Mongoose)
- [x] Centralized error handling + standard response envelopes
- [x] `GET /health` and `GET /ready`
- [x] Security middleware: helmet, CORS allowlist, rate limit, 10 kB body limit,
      NoSQL sanitizer
- [x] React 19 + Vite + Tailwind CSS 4 frontend
- [x] Mobile-first layout: sidebar, header, bottom navigation, safe-area support
- [x] Light / dark / system theme foundation
- [x] Dashboard placeholder with sample financial widgets (clearly labelled)
- [x] Reusable UI components, loading/error states, error boundary
- [x] Web manifest + mobile meta tags (PWA-ready foundation)
- [x] Axios client with single-flight refresh interceptor (ready for Phase 2)
- [x] Backend tests (Vitest + Supertest)
- [x] Docs: PRD, architecture, API, database, roadmap, README
- [x] `.env.example` files, `.gitignore`, `.cursorignore`

**Deliverable:** working application foundation. ✅

## Phase 2 — Authentication and device approval ✅

- [x] Single-owner registration (public registration closes after setup)
- [x] Owner login with JWT access (15 min) + refresh cookie (7 days)
- [x] Refresh token rotation + hashed storage + reuse detection
- [x] Account lockout after failed attempts
- [x] New-device request workflow (pending screen, approve/reject)
- [x] Approved device management, revocation, logout other devices
- [x] Session management
- [x] Protected account recovery
- [x] Auth rate limiting, `requireAuth` middleware
- [x] `/login`, pending-approval and device-request UI
- [x] Auth + device approval tests (PRD §27)

**Deliverable:** private owner-only application access. ✅

## Phase 3 — Property and tenant management

- [ ] Property setup
- [ ] Ground-floor and first-floor units (add/edit/archive)
- [ ] Tenant CRUD, profiles, occupancy tracking
- [ ] Tenancy assignment (one active tenant per unit)
- [ ] Historical tenant records

## Phase 4 — Rent and payment management

- [ ] Monthly invoice generation (no duplicates)
- [ ] Manual payment recording (cash, bank, Easypaisa, JazzCash, cheque, other)
- [ ] Full / partial / advance payments and allocations
- [ ] Outstanding balances and status automation (paid/partial/overdue/pending)
- [ ] Payment corrections, reversals, refunds with audit trail
- [ ] Monthly rent register

## Phase 5 — Dashboard and analytics

- [ ] Live summary cards (expected, collected, outstanding, collection rate)
- [ ] Monthly collection and yearly income charts (Recharts)
- [ ] Tenant payment status, occupancy overview, recent activity
- [ ] Quick actions wired to real modules

## Phase 6 — Automation

- [ ] Rent due / overdue reminders (Asia/Karachi)
- [ ] Automatic rent increases with preview and duplicate protection
- [ ] Lease expiry reminders
- [ ] Notification center, unread counts, filters
- [ ] Scheduled jobs with idempotency guards

## Phase 7 — Reports and additional features

- [ ] Monthly / yearly PDF reports
- [ ] CSV and Excel exports
- [ ] Payment receipts (PDF)
- [ ] Deposit management
- [ ] Expense tracking and profitability
- [ ] Tenant/unit/custom-range reports

## Phase 8 — Testing and deployment

- [ ] Financial calculation unit tests
- [ ] Device approval acceptance tests
- [ ] Postman collection
- [ ] Mobile responsiveness testing
- [ ] Backup and restore verification
- [ ] Production deployment (Vercel + Render/Railway + Atlas)
- [ ] Final documentation and security review

## Future (P2)

- [ ] Installable PWA (service worker, offline report viewing)
- [ ] Agreement document storage
- [ ] Urdu language support
- [ ] Optional email summaries
- [ ] Advanced income forecasting
