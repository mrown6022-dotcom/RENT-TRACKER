# ROMA — Rent Owner Management App

Private rent tracking web application for a single property owner managing a
double-storey house (ground floor + first floor). Web-first, mobile-responsive,
PKR currency, Asia/Karachi timezone.

**Stack:** React 19 · Vite · TypeScript · Tailwind CSS 4 · Express 5 · MongoDB ·
Mongoose · Zod · TanStack Query · Axios · Recharts · PDFKit · ExcelJS.

**Status:** Phase 2 (Authentication & Device Approval) complete and verified.
Business modules (Phases 3–8) follow the roadmap in `docs/ROADMAP.md`.

## Prerequisites

- Node.js 24+ (verified on Node 26.15.0, npm 11.21.3)
- MongoDB (local) or a MongoDB Atlas connection string
- Git (optional)

## Setup

```bash
# 1. Install all workspace dependencies (single lockfile at root)
npm install

# 2. Backend environment
copy backend\.env.example backend\.env
#    Edit backend\.env:
#      MONGODB_URI            local or Atlas connection string
#      JWT_ACCESS_SECRET      64-char random hex (unique)
#      JWT_REFRESH_SECRET     64-char random hex (must differ)
#      SETUP_TOKEN            required once for first-run owner setup
#      COOKIE_SAME_SITE       strict (default) | lax | none (prod HTTPS only)

# 3. Frontend environment (optional - defaults to http://localhost:5000)
copy frontend\.env.example frontend\.env
```

Generate secrets without committing them:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Run locally

```bash
# Terminal 1 - API (http://localhost:5000)
npm run dev:backend

# Terminal 2 - web app (http://localhost:5173)
npm run dev:frontend
```

### First-run owner setup

1. Open `http://localhost:5173/setup`.
2. Enter the owner name, email, strong password (10+ chars, letter + number)
   and the `SETUP_TOKEN` from `backend/.env`.
3. **Save the one-time recovery key** shown after setup. Only its bcrypt hash
   is stored; it cannot be recovered later.
4. Public setup closes permanently after the single owner exists.

### Sign-in and device approval

- The setup device is approved automatically.
- Signing in from any other browser/device creates a pending login request.
  That browser waits on `/device-pending` until the owner approves it from an
  already approved device (Devices → Requests) or completes account recovery.
- Approved devices can be revoked at any time; revocation ends that device's
  sessions immediately.
- Lost password + lost device: use `/recover` with the saved recovery key.
  Recovery rotates the recovery key, revokes all sessions and approved devices,
  and approves the recovering device.

Health checks:

- `GET http://localhost:5000/health` — liveness
- `GET http://localhost:5000/ready` — readiness (needs MongoDB)

> The API refuses to start if environment configuration is invalid or MongoDB
> is unreachable.

## Scripts (root)

| Command | Purpose |
| --- | --- |
| `npm run dev:backend` | Start API with hot reload (tsx watch) |
| `npm run dev:frontend` | Start Vite dev server |
| `npm run build` | Type-check + build backend and frontend |
| `npm test` | Backend tests (Vitest + Supertest) |
| `npm run lint` | ESLint both workspaces |
| `npm run typecheck` | Strict TypeScript, both workspaces |
| `npm run audit` | `npm audit` |

## Project structure

```text
backend/    Express 5 API (src/config, middleware, modules, utils, tests)
frontend/   React 19 SPA (app, layouts, components, features, pages, lib)
docs/       PRD, architecture, API, database, roadmap
SESSION.txt Running session log (resume point)
```

## Phase 2 highlights

- Single-owner registration gated by constant-time `SETUP_TOKEN`; setup closes
  atomically after the first owner (unique `ownerKey`).
- Access JWT (15 min) in memory only; refresh JWT (7 days) in an `HttpOnly`
  cookie `roma_refresh` scoped to `/api/v1/auth`.
- Refresh rotation: every refresh atomically claims the session, revokes it and
  issues a new session; only bcrypt hashes of refresh tokens are stored.
- Reuse detection: a rotated (superseded) token replayed triggers full session
  revocation + `refresh_reuse_detected` audit log. Explicitly revoked sessions
  (logout, sign-out-others, device revocation, recovery) simply fail.
- CSRF: `SameSite` cookie policy + `Origin` allowlist check on `/auth/refresh`
  and `/auth/logout`; CORS credentials restricted to configured origins.
- Account lockout: 5 failed password attempts → 15-minute lock (`429 ACCOUNT_LOCKED`).
- New-device approval workflow with 24h expiry, atomic approve/reject, in-app
  notifications, polling pending screen, and approved-device revocation.
- Account recovery: one-time 64-hex recovery key, password reset, session/device
  revocation, new recovery key issued.
- Owner profile, change password (signs out other sessions), recovery-key
  rotation, session list/revoke, sign out other sessions.
- Rate limits: 100 req/min global API, 10 failed req/min on `/api/v1/auth`.
- Auth integration tests (21 passing) including rotation/reuse and revocation
  cascade regression coverage.

## Dependency verification

Versions are checked against the npm registry on 2026-12-19 (web search was
unavailable). Notable decisions:

- **TypeScript 6.0.3** — newest release supported by `typescript-eslint@8.76`
  (`<6.1.0`). TypeScript 7 would break linting.
- **Custom NoSQL sanitizer** — `express-mongo-sanitize` is unmaintained and
  incompatible with Express 5's `req.query` getter.
- **bcryptjs 3.0.3**, **jsonwebtoken 9.0.3**, **cookie-parser 1.4.7** for
  authentication; frontend **react-hook-form 7.94.0**, **@hookform/resolvers 7.0.22**.
- `npm audit --audit-level=high` is part of quality gates; 0 vulnerabilities at
  Phase 2 completion.

## Documentation

- `docs/PRD.md` — product requirements (v1.0)
- `docs/ARCHITECTURE.md` — stack, structure, request pipeline, auth & security
- `docs/API.md` — response standards + implemented endpoints
- `docs/DATABASE.md` — implemented collections, indexes, financial rules
- `docs/ROADMAP.md` — 8 phases and current status
- `SESSION.txt` — latest work log and resume instructions

## Next task

Phase 3 — Property and tenant management. See `docs/ROADMAP.md`.
