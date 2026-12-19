# ROMA — Architecture

> Status: Phase 2 complete — foundation + authentication and device approval
> implemented. Business modules arrive in Phases 3–8.

## 1. System overview

```text
Approved device (desktop / tablet / mobile browser)
        │  HTTPS, React SPA
        ▼
React 19 + Vite + TypeScript + Tailwind CSS
  Dashboard · layout shell · API client · theme
        │  REST /api/v1 (JSON, Bearer token in Phase 2+)
        ▼
Express 5 + TypeScript API
  Security middleware · Zod validation · error envelope
  Modular domain services (Phases 2–8)
        │  Mongoose 9
        ▼
MongoDB Atlas
  Financial and application records
```

## 2. Verified stack (Phase 1)

Versions were resolved from the npm registry on 2026-12-19 (web search was
unavailable; registry + `npm audit` used instead).

| Layer | Package | Verified version |
| --- | --- | --- |
| Runtime | Node.js | 26.15.0 installed (Active LTS line) |
| Backend framework | express | 5.3.0 |
| ODM | mongoose | 9.13.6 |
| Validation | zod | 4.6.7 |
| Security headers | helmet | 9.0.0 |
| CORS | cors | 2.8.6 |
| Rate limiting | express-rate-limit | 8.7.6 |
| Logging (dev) | morgan | 1.12.1 |
| Env loading | dotenv | 18.0.10 |
| Language | typescript | 6.0.3 |
| Tests | vitest + supertest | 5.1.2 / 7.3.2 |
| Lint | eslint + typescript-eslint | 10.17.0 / 8.76.0 |
| Frontend | react / react-dom | 19.3.1 |
| Routing | react-router-dom | 7.18.8 |
| Server state | @tanstack/react-query | 5.108.9 |
| HTTP | axios | 1.22.0 |
| Icons | lucide-react | 1.94.0 |
| Build | vite / @vitejs/plugin-react | 8.4.4 / 6.3.1 |
| Styling | tailwindcss / @tailwindcss/vite | 4.3.5 |
| Password hashing (P2) | bcryptjs | 3.0.3 |
| JWT (P2) | jsonwebtoken | 9.0.3 |
| Refresh cookie parsing (P2) | cookie-parser | 1.4.7 |
| Forms (P2) | react-hook-form / @hookform/resolvers | 7.94.0 / 7.0.22 |

### Version decisions

- **TypeScript 6.0.3, not 7.1.2** — `typescript-eslint@8.76` supports
  `>=4.8.4 <6.1.0`. TS 7 (native compiler) would break linting, so the newest
  supported 6.0.x release is used. Revisit when typescript-eslint supports TS 7.
- **Custom NoSQL sanitizer, not `express-mongo-sanitize`** — the package is
  unmaintained (last publish 2022) and incompatible with Express 5's getter-only
  `req.query`. `src/middleware/sanitize.ts` strips `$`-prefixed and dotted keys
  from bodies/params; query input is validated with Zod and never passed to
  Mongoose raw.

## 3. Repository layout (actual)

```text
E:\RENT TRACKER
├── backend/
│   ├── src/
│   │   ├── config/env.ts          # Zod-validated env, crash on bad config
│   │   ├── config/db.ts           # Mongoose connect / disconnect
│   │   ├── middleware/
│   │   │   ├── errorHandler.ts    # Central standard error envelope
│   │   │   ├── notFound.ts        # 404 envelope
│   │   │   ├── sanitize.ts        # Express 5-safe NoSQL guard
│   │   │   └── validate.ts        # Zod body validation factory
│   │   ├── modules/
│   │   │   ├── health/            # /health, /ready
│   │   │   └── index.ts           # /api/v1 router (future modules)
│   │   ├── utils/                 # ApiError, envelopes, helpers
│   │   ├── app.ts                 # Middleware stack + route mounts
│   │   └── server.ts              # DB connect → listen → graceful shutdown
│   ├── tests/                     # Vitest + Supertest
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── app/                   # App, Providers, ThemeProvider
│   │   ├── auth/tokenStore.ts     # In-memory access token
│   │   ├── components/            # ErrorBoundary + ui primitives
│   │   ├── features/system/       # API health hook
│   │   ├── hooks/                 # useTheme
│   │   ├── layouts/               # Sidebar, Header, MobileNav, AppLayout
│   │   ├── lib/                   # env validation, axios, formatting
│   │   ├── pages/                 # Dashboard, placeholder, 404
│   │   ├── styles/index.css       # Tailwind v4 theme
│   │   └── types/
│   ├── public/                    # icon + web manifest (PWA-ready)
│   ├── .env.example
│   └── package.json
├── docs/
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   ├── API.md
│   ├── DATABASE.md
│   └── ROADMAP.md
├── SESSION.txt                    # Resume log
├── package.json                   # npm workspaces root
├── .gitignore / .cursorignore
└── README.md
```

## 4. Backend request pipeline

Order matters:

1. `helmet()` — security headers.
2. `cors()` — explicit origin allowlist from `CORS_ORIGINS`.
3. `express.json({ limit: '10kb' })` + urlencoded parser.
4. `sanitizeRequest` — NoSQL operator stripping.
5. `morgan('dev')` — development logging only.
6. Health probes (`GET /health`, `GET /ready`) — mounted before rate limits.
7. Global rate limit on `/api` (100 requests/minute) with standard 429 envelope.
8. Strict auth rate limit on `/api/v1/auth` (10 failed req/min, successes skipped).
9. `/api/v1` router (health; auth, owner, devices, device-requests in Phase 2).
10. `notFound` — standard 404 envelope.
11. `errorHandler` — central error mapping (ApiError, Zod, CastError, duplicate
    key, payload too large, malformed JSON, unknown 500).

### Phase 2 auth pipeline

- `requireAuth`: verifies bearer access JWT (`type: access`), reloads session
  (exists, not revoked, not expired, same owner) and device (must be `approved`),
  then attaches `req.user = { id, deviceId, deviceMongoId, sessionId }`.
  Revocation takes effect on the next request even before the access token expires.
- `requireTrustedOrigin`: for `/auth/refresh` and `/auth/logout`, a present
  `Origin` header must be in `CORS_ORIGINS`.
- Refresh tokens stored only as bcrypt hashes in `sessions`; access and pending
  tokens are never stored.
- Device approve/reject use atomic `findOneAndUpdate` claims; duplicate decisions
  return `409 CONFLICT`; expired requests return `410 REQUEST_EXPIRED`.
- Refresh rotation: each refresh revokes the old session, creates a new session,
  and sets `replacedBySessionId` on the old one. Replaying a superseded token
  revokes all owner sessions; explicitly revoked sessions (logout, sign-out
  others, device revocation, password change, recovery) fail without side effects.
- Frontend `AuthProvider` bootstraps via setup-status → refresh → `/owner/me`;
  `RequireAuth` guards the app shell, `PublicOnly` guards `/login` and
  `/device-pending`; protected APIs use `client`, public auth endpoints use
  `refreshClient` (no refresh interceptor).

## 5. API conventions

Success:

```json
{ "success": true, "data": {} }
```

Paginated success:

```json
{
  "success": true,
  "data": [],
  "pagination": { "total": 100, "page": 1, "limit": 20, "totalPages": 5 }
}
```

Error:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "fields": { "email": ["Invalid email address"] }
  }
}
```

Error codes: `VALIDATION_ERROR`, `INVALID_REQUEST`, `UNAUTHORIZED`,
`TOKEN_EXPIRED`, `TOKEN_INVALID`, `REFRESH_TOKEN_INVALID`, `FORBIDDEN`,
`NOT_FOUND`, `CONFLICT`, `RATE_LIMIT_EXCEEDED`, `PAYLOAD_TOO_LARGE`,
`SERVICE_UNAVAILABLE`, `INTERNAL_ERROR`.

## 6. Environment variables

Backend (`backend/.env`, template in `.env.example`):

| Variable | Required | Notes |
| --- | --- | --- |
| `NODE_ENV` | No | development / test / production |
| `PORT` | No | default 5000 |
| `MONGODB_URI` | Yes | `mongodb://` or `mongodb+srv://`; validated at boot |
| `CLIENT_URL` | No | frontend origin |
| `CORS_ORIGINS` | No | comma-separated allowlist (no wildcard) |
| `JWT_ACCESS_SECRET` | Yes | ≥32 chars, not placeholder |
| `JWT_REFRESH_SECRET` | Yes | ≥32 chars, must differ from access secret |
| `SETUP_TOKEN` | Yes | ≥32 chars, required once for owner setup |
| `ACCESS_TOKEN_TTL` | No | default `15m` |
| `REFRESH_TOKEN_TTL_DAYS` | No | default `7` (1–30) |
| `COOKIE_SAME_SITE` | No | `strict` (default) / `lax` / `none`; `none` requires `NODE_ENV=production` |

Secrets are validated by Zod at boot; the process exits on invalid config. Real
secrets live only in gitignored `backend/.env`.

Frontend (`frontend/.env`, template in `.env.example`):

| Variable | Required | Notes |
| --- | --- | --- |
| `VITE_API_BASE_URL` | No | defaults to `http://localhost:5000`; validated with Zod |

## 7. Security foundation

- Zod-validated environment; the process exits on invalid config.
- Explicit CORS allowlist, credentials enabled, no wildcard.
- Helmet security headers; `x-powered-by` disabled.
- 10 kB JSON body limit.
- Global rate limiting with standard error envelope.
- NoSQL operator stripping for bodies/params.
- Central error handling that never leaks stack traces to clients.
- Access token design: memory-only (`tokenStore`), refresh cookie HttpOnly
  (Phase 2 implementation), single-flight refresh interceptor already in place.
- Secrets only in `.env` (gitignored); `.env.example` committed.
- `.cursorignore` keeps secrets out of AI context.

## 8. Mobile and PWA strategy

- The web app is built mobile-first: responsive grid, touch-friendly targets
  (≥ 40 px), collapsible sidebar, mobile bottom navigation with safe-area inset.
- `viewport-fit=cover`, `theme-color`, apple mobile web-app meta tags and a web
  app manifest are included in Phase 1.
- Installable PWA (service worker, offline caching, PNG icon set, push
  notifications) is a PRD P2 item, scheduled after the core financial modules.
- The same responsive web app serves desktop and mobile; no separate native app
  is planned.

## 9. Testing and quality gates

- `npm run typecheck` — strict TypeScript, backend + frontend.
- `npm run lint` — ESLint flat config, both workspaces.
- `npm test` — Vitest + Supertest (health, readiness, 404, payload limit).
- `npm run build` — backend `tsc` emit + frontend production bundle.
- `npm audit` — dependency vulnerability check.

## 10. Deployment (planned)

- Frontend: Vercel (`VITE_API_BASE_URL` set in dashboard).
- Backend: Render or Railway (env vars set in dashboard; `/health` liveness,
  `/ready` readiness).
- Database: MongoDB Atlas with restricted DB user and IP allowlist.
- HTTPS only; refresh cookie `Secure; HttpOnly; SameSite=Strict` in production.
