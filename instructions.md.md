<mark>`# Full-Stack Project Blueprint & Prompt Sheet`</mark> `### MERN + TypeScript — Industry Agnostic > **Version:** 2.2 > **Document snapshot:** Practices are maintained over time — dependency numbers in this file are **not** authoritative. > **Audience:** Solo developers, AI coding assistants (Cursor, Copilot, Claude), team developers, non-technical stakeholders > **Purpose:** Copy-paste prompts, security checklists, folder structure, and API documentation standards for any full-stack project — not tied to any specific industry. --##` ⚠️� `Version Safety Rule (Read First) > **Never copy version numbers from this document (or from memory) into `package.json`.** Old pins stay vulnerable; docs go stale the day they ship. ### For humans 1. Open [npmjs.com](https://www.npmjs.com/) for each package — confirm **latest** and read the **Security** / advisory links if shown. 2. Prefer the **newest patched release** on a supported major line — not an old pin “because the tutorial said so.” 3. After install: `npm audit` and fix **high/critical** before shipping. ```bash npm show <package-name> version` _`# latest published`_ `npm view <package-name> time.modified` _`# how fresh “latest” is`_ `npm audit` _`# installed tree`_ ```` ### For AI assistants (mandatory) Before you write or edit **`package.json`**, **`package-lock.json`**, or recommend install commands: 1. **Web search** (use your built-in web search tool when available) for **each** non-trivial dependency, for example: - `"npm <package-name> latest version"` - `"<package-name> npm security advisory"` or `"<package-name> CVE"` For **Node.js**, search e.g. `"Node.js LTS current release"` and align with **Active LTS**, not EOL versions.` 

```
2. Cross-check with **`npm show <package> version`** in the terminal when the
environment allows — search can lag; npm registry is ground truth for the semver
string.
3. If search turns up an **unpatched CVE** on `latest`, search again for **patched
version** or mitigation (or choose an alternative package).
4. In your reply, **briefly state** what you verified (e.g. “searched + `npm show
express version` → using `^5.x.y`”) — do not silently invent versions.
5. Use **`^`** ranges in `package.json` for application deps unless you have a
documented reason to pin an exact version — then pin **to a verified good
release**, not an old one.
**No hardcoded version table in this file** — the list below is only **names to
verify** (not versions):
| Package (verify each) | What to search / check |
| --------------------- | ---------------------- |
| `express` | Latest stable major line; Express / Node compatibility; advisories |
| `mongoose` | Latest stable; compatibility with your MongoDB driver / Atlas |
| `zod` | Latest stable; note if a new major is in beta — don’t adopt beta for
production without intent |
| `jsonwebtoken`, `bcryptjs`, `express-rate-limit`, `helmet`, `cors`, `socket.io` |
Same pattern: npm latest + advisory search |
Repeat for **every** dependency you add (including `react`, `vite`, `@sentry/node`,
etc.).
---
## Table of Contents
1. [Tech Stack](#1-tech-stack)
2. [Repository Structure](#2-repository-structure)
3. [Environment Variables](#3-environment-variables)
4. [Backend Architecture](#4-backend-architecture)
5. [API Documentation Standard](#5-api-documentation-standard)
6. [Backend Security Checklist](#6-backend-security-checklist)
7. [Frontend Architecture](#7-frontend-architecture)
8. [Frontend Security Checklist](#8-frontend-security-checklist)
9. [AI Workflow, CI & Git Hygiene](#9-ai-workflow-ci--git-hygiene)
10. [Postman & Testing Guide](#10-postman--testing-guide)
11. [Master Prompts](#11-master-prompts)
12. [Domain Add-On Prompts](#12-domain-add-on-prompts)
13. [Document Maintenance](#13-document-maintenance)
---
```

|`## 1. Tech Stack`<br>`> Replace`<YOUR_DOMAIN_UI_LIB>` with whatever fits your industry (e.g.`<br>`FullCalendar for scheduling, Chart.js for analytics, react-map-gl for mapping,`<br>`etc.)`|
|---|
|`| Layer                | Choice                        | Versions | Notes`<br>`|`<br>`| -------------------- | ----------------------------- | -------- |`|
|`-------------------------- |`<br>`|**Runtime**          | Node.js                       |**Web search** current`<br>`**Active LTS** — never hardcode an LTS number from docs | Use [nodejs.org]`<br>`(https://nodejs.org/) + search |`<br>`|**Framework**        | Express                       |**Search +`npm show`**`<br>`latest stable | Major lines change — verify |`<br>`|**Language**         | TypeScript                    |**Search +`npm show`<br>`typescript`** | Strict mode enabled        |`<br>`|**Database**         | MongoDB Atlas                 | —        | Cloud-hosted`<br>`|`<br>`|**ODM**              | Mongoose                      |**Search +`npm show`** |`<br>`Match driver / Atlas docs  |`<br>`|**Validation**       | Zod                           |**Search +`npm show`** |`<br>`Env + request bodies       |`<br>`|**Auth**             | Google OAuth + Email/Password | —        | Passport.js`<br>`strategies     |`<br>`|**JWT**              | jsonwebtoken                  |**Search +`npm show` +`<br>`advisory** | Access + refresh tokens    |`<br>`|**Password hashing** | bcryptjs                      |**Search +`npm show`** |`<br>`Zero native deps           |`<br>`|**Security headers** | helmet                        |**Search +`npm show` +`<br>`advisory** | Tune CSP for your SPA/CDN |`<br>`|**CORS**             | cors                          |**Search +`npm show`** |`<br>`Explicit origin allowlist  |`<br>`|**Rate limiting**    | express-rate-limit            |**Search +`npm show`** |`<br>`Per-route limits           |`<br>`|**NoSQL sanitize**   | express-mongo-sanitize        |**Search +`npm show`** |`<br>`Prevent injection          |`<br>`|**Real-time**        | socket.io                     |**Search +`npm show`** |`<br>`Room-based events          |`<br>`|**Job scheduling**   | node-cron                     |**Search +`npm show`** |`<br>`Background tasks           |`<br>`|**Email**            | nodemailer                    |**Search +`npm show`** |`<br>`SMTP / Resend / SendGrid   |`|



|`|**Logging**          | winston                       |**Search +`npm show`** |`<br>`Structured production logs |`<br>`|**Monitoring**       | @sentry/node                 |**Search +`npm show` +`<br>`Sentry docs** | Error tracking             |`<br>`|**Frontend**         | React + Vite                  |**Search +`npm show`**`<br>`each | SPA                        |`<br>`|**Routing**          | react-router-dom              |**Search +`npm show`** |`<br>`Protected routes           |`<br>`|**Server state**     | TanStack Query                |**Search +`npm show`** |`<br>`Caching + retries          |`<br>`|**HTTP client**      | Axios                         |**Search +`npm show`** |`<br>`Interceptors for refresh   |`<br>`|**Forms**            | React Hook Form + Zod         |**Search +`npm show`**`<br>`each | Validated forms            |`<br>`|**HTML sanitize**    | DOMPurify                     |**Search +`npm show` +`<br>`advisory** | Frontend XSS prevention    |`<br>`|**Domain UI**        |`<YOUR_DOMAIN_UI_LIB>`        | —                |`<br>`Industry-specific          |`<br>`|**Deploy: Frontend** | Vercel                        | —                | Set env`<br>`vars in dashboard  |`<br>`|**Deploy: Backend**  | Render / Railway              | —                | Set env`<br>`vars in dashboard  |`<br>`|**Deploy: DB**       | MongoDB Atlas                 | —                | IP`<br>`allowlist required      |`<br>|
|---|
|`**Token lifetime standard:**`<br>`- Access JWT:`15 minutes` — sent in`Authorization: Bearer` header`<br>`- Refresh token:`7 days` — stored in`HttpOnly; Secure; SameSite=Strict` cookie`<br>`---`|
|`## 2. Repository Structure`<br>`````<br>`ProjectRoot/`<br>`├── backend/`<br>`│   ├── src/`<br>`│   │   ├── server.ts                  # Entry: DB connect → cron start → listen`<br>`│   │   ├── app.ts                     # Express app: middleware stack + route`<br>`mounts`<br>`│   │   ├── config/`<br>`│   │   │   ├── env.ts                 # Zod-validated env — crash on startup if`<br>`misconfigured`|



|`│   │   │`<br>`│   │   │`<br>`present)`<br>`│   │   ├`<br>`│   │   │`<br>`│   │   │`<br>`│   │   │`<br>`│   │   │`<br>`│   │   ├`<br>`│   │   │`<br>`│   │   │`<br>`│   │   │`<br>`│   │   │`<br>`│   │   │`<br>`│   │   │`<br>`│   │   │`<br>`│   │   │`<br>`│   │   │`<br>`│   │   │`<br>`│   │   │`<br>`│   │   │`<br>`│   │   ├`<br>`│   │   │`<br>`│   │   │`<br>`│   │   ├`<br>`│   │   │`<br>`│   │   ├`<br>`│   │   │`<br>`│   │   │`<br>`│   │   │`<br>`│   │   │`<br>`│   │   └`<br>`│   │`<br>`│   ├── p`<br>`│   │   ├`<br>`│   │   └`<br>`│   ├── .`<br>`│   ├── .`<br>`│   ├── p`<br>`│   └── t`<br>`│`<br>`├── front`<br>`│   ├── s`<br>`│   │   ├`<br>`│   │   ├`|`├──`<br>`└──`<br>`── mid`<br>`├──`<br>`├──`<br>`├──`<br>`└──`<br>`── mod`<br>`├──`<br>`│`<br>`│`<br>`│`<br>`│`<br>`├──`<br>`│`<br>`│`<br>`│`<br>`│`<br>`│`<br>`└──`<br>`── ser`<br>`├──`<br>`└──`<br>`── soc`<br>`└──`<br>`── uti`<br>`├──`<br>`├──`<br>`├──`<br>`└──`<br>`── typ`<br>`└──`<br>`ostman`<br>`── col`<br>`── env`<br>`env.ex`<br>`gitign`<br>`ackage`<br>`sconfi`<br>`end/`<br>`rc/`<br>`── mai`<br>`── App`|`db.ts`<br>`passport.ts`<br>`dleware/`<br>`requireAuth.ts`<br>`validate.ts`<br>`roleGuard.ts`<br>`errorHandler.ts`<br>`ules/`<br>`auth/`<br>`├── auth.routes.ts`<br>`├── auth.controller.t`<br>`├── auth.service.ts`<br>`└── auth.schema.ts`<br>`users/`<br>`├── user.routes.ts`<br>`├── user.controller.t`<br>`├── user.service.ts`<br>`├── user.model.ts`<br>`└── user.schema.ts`<br>`<resource>/`<br>`vices/`<br>`email.service.ts`<br>`cron.service.ts`<br>`kets/`<br>`index.ts`<br>`ls/`<br>`jwt.ts`<br>`encryption.ts`<br>`ownershipCheck.ts`<br>`tokenCompare.ts`<br>`es/`<br>`express.d.ts`<br>`/`<br>`lection.json`<br>`ironment.json`<br>`ample`<br>`ore`<br>`.json`<br>`g.json`<br>`n.tsx`<br>`.tsx`|`# mongoose.connect + disconnect`<br>`# Google OAuth strategy (only if env vars`<br>`# JWT verify → attach req.user`<br>`# Zod schema factory → 400 on failure`<br>`# Resource-level role enforcement`<br>`# Central error → standard JSON response`<br>`# One folder per domain resource`<br>`s`<br>`# Zod schemas for this module`<br>`s`<br>`# Repeat for each domain resource`<br>`# Nodemailer wrapper`<br>`# node-cron background jobs`<br>`# Socket.io auth guard + room setup`<br>`# signAccess, signRefresh, verify`<br>`# AES-256-GCM encrypt/decrypt`<br>`# Assert resource belongs to req.user`<br>`# crypto.timingSafeEqual wrapper`<br>`# Augment Express Request with req.user`<br>`# Postman collection (committed)`<br>`# Postman env template (no real secrets)`<br>`# Committed template with dummy values`<br>`# Strict mode required`<br>`# Route definitions`|
|---|---|---|---|



```
│   │   ├── lib/
│   │   │   ├── env.ts                 # VITE_* Zod validation
│   │   │   └── api/
│   │   │       ├── client.ts          # Axios base + withCredentials +
interceptors
│   │   │       └── refreshClient.ts   # Separate instance for refresh (no loop)
│   │   ├── auth/
│   │   │   ├── AuthProvider.tsx       # Context: user, login, logout
│   │   │   └── tokenStore.ts          # In-memory token (never localStorage)
│   │   ├── components/
│   │   │   ├── RequireAuth.tsx        # Route guard
│   │   │   └── ErrorBoundary.tsx      # Catch render errors
│   │   ├── features/                  # Domain modules (one per API resource)
│   │   │   └── <resource>/
│   │   │       ├── api.ts             # TanStack Query hooks
│   │   │       ├── components/
│   │   │       └── types.ts
│   │   └── pages/
│   ├── .env.example
│   ├── .gitignore
│   └── package.json
│
└── docs/
   ├── PROJECT_BLUEPRINT.md           # This file
   └── BACKEND_PLANNING.md            # Detailed planning doc
```
**Rules — never break these:**
- Never commit `.env`, `node_modules`, `dist/`, or `build/`
- Always commit `.env.example` with placeholder values and comments
- One source of truth for env validation: `src/config/env.ts` (backend),
`src/lib/env.ts` (frontend)
- TypeScript strict mode always on — no `any` unless explicitly typed and commented
### `.gitignore` — dependencies, env files, secrets, and build output
**Commit:** source code, `package.json` / lockfiles, `.env.example`, Postman
templates (no real secrets), `README`, and `docs/`.
**Never commit:** real secrets, `node_modules`, or generated bundles.
Use a **root** `.gitignore` (or matching `backend/.gitignore` +
`frontend/.gitignore`) so **all** of the following stay out of git:
```



<!-- Start of picture text -->
```gitignore<br># Dependencies (never commit — reinstall with npm ci)<br>node_modules/<br># Environment & secrets — NEVER commit (only .env.example is allowed)<br>.env<br>.env.*<br>!.env.example<br># Private keys and common secret filenames<br>*.pem<br>*.key<br>id_rsa<br>id_ed25519<br>*.p12<br>*.pfx<br># Build output<br>dist/<br>build/<br>out/<br>*.tsbuildinfo<br># Logs & coverage<br>*.log<br>npm-debug.log*<br>yarn-debug.log*<br>yarn-error.log*<br>coverage/<br>.nyc_output/<br># OS / editor noise (add .vscode/ or .idea/ only if your team agrees not to share<br>them)<br>.DS_Store<br>Thumbs.db<br>```<br>**Rules:**<br>- **`node_modules/`** — must be ignored everywhere it exists (root, `backend/`,<br>`frontend/`). Lockfile (`package-lock.json` or `pnpm-lock.yaml`) **is** committed<br>for reproducible installs.<br>- **`.env`, `.env.local`, `.env.production`, `.env.development`** — all covered by<br>`.env.*` with the `!.env.example` exception. Do not add “override” files that<br>contain secrets with a pattern that would be committed.<br><!-- End of picture text -->

```
- **Verify before first push:** `git status` must not list `.env` or
`node_modules`. Use `git check-ignore -v path` if unsure.
**AI / IDE indexing:** Keep secrets out of model context — see [Section 9](#9-ai-
workflow-ci--git-hygiene) (`.cursorignore` and copy-paste rules).
---
## 3. Environment Variables
### Backend `.env.example`
```env
# ── Server ──────────────────────────────────────────────────────────────
NODE_ENV=development
PORT=5000
# ── Database ─────────────────────────────────────────────────────────────
MONGODB_URI=mongodb://localhost:27017/your_db_name
# Production: mongodb+srv://<user>:<pass>@cluster.mongodb.net/your_db
# ── JWT ───────────────────────────────────────────────────────────────────
# Generate: node -e
"console.log(require('crypto').randomBytes(64).toString('hex'))"
JWT_ACCESS_SECRET=replace_with_64_char_hex
JWT_REFRESH_SECRET=replace_with_different_64_char_hex
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
# ── Google OAuth (optional — remove if not using) ──────────────────────
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_CALLBACK_URL=http://localhost:5000/api/v1/auth/google/callback
# ── Frontend URL ──────────────────────────────────────────────────────────
CLIENT_URL=http://localhost:5173
# Production: https://yourdomain.com
# ── CORS (comma-separated for multiple origins) ────────────────────────
CORS_ORIGINS=http://localhost:5173,http://localhost:3000
# ── Encryption (for storing sensitive third-party tokens) ────────────
# Generate: openssl rand -hex 32
ENCRYPTION_KEY=replace_with_64_char_hex
```



<!-- Start of picture text -->
# ── Email (Nodemailer) ────────────────────────────────────────────────────<br>SMTP_HOST=smtp.resend.com<br>SMTP_PORT=465<br>SMTP_USER=resend<br>SMTP_PASS=your_smtp_api_key<br>EMAIL_FROM=noreply@yourdomain.com<br># ── Push Notifications (optional) ────────────────────────────────────────<br># Generate: npx web-push generate-vapid-keys<br>VAPID_PUBLIC_KEY=your_vapid_public_key<br>VAPID_PRIVATE_KEY=your_vapid_private_key<br>VAPID_EMAIL=mailto:admin@yourdomain.com<br># ── Monitoring ────────────────────────────────────────────────────────────<br>SENTRY_DSN=https://your_sentry_dsn_here<br>```<br>### Frontend `.env.example`<br>```env<br># ── API ───────────────────────────────────────────────────────────────────<br>VITE_API_BASE_URL=http://localhost:5000<br># ── Push Notifications (public key only) ─────────────────────────────────<br>VITE_VAPID_PUBLIC_KEY=your_vapid_public_key<br># ── Feature Flags (optional) ─────────────────────────────────────────────<br>VITE_ENABLE_REAL_TIME=true<br>```<br>### Env Validation Pattern (Backend)<br>```typescript<br>// src/config/env.ts<br>import { z } from 'zod';<br>const envSchema = z.object({<br>NODE_ENV: z.enum(['development', 'production', 'test']),<br>PORT: z.string().transform(Number).default('5000'),<br>MONGODB_URI: z.string().url(),<br>JWT_ACCESS_SECRET: z.string().min(32),<br>JWT_REFRESH_SECRET: z.string().min(32),<br>JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),<br>JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),<br>CLIENT_URL: z.string().url(),<br><!-- End of picture text -->



<!-- Start of picture text -->
CORS_ORIGINS: z.string(),<br>ENCRYPTION_KEY: z.string().length(64),<br>// Optional — only required if feature is enabled<br>GOOGLE_CLIENT_ID: z.string().optional(),<br>GOOGLE_CLIENT_SECRET: z.string().optional(),<br>SMTP_HOST: z.string().optional(),<br>SENTRY_DSN: z.string().optional(),<br>});<br>const parsed = envSchema.safeParse(process.env);<br>if (!parsed.success) {<br>console.error( '❌ Invalid environment variables:' , parsed.error.flatten().fieldErrors);<br>process.exit(1);   // Crash immediately — never run with bad config<br>}<br>export const env = parsed.data;<br>```<br>---<br>## 4. Backend Architecture<br>### Middleware Stack Order (app.ts)<br>Every request passes through this chain in order. Order matters.<br>```typescript<br>// src/app.ts<br>import * as Sentry from '@sentry/node';<br>import express from 'express';<br>import helmet from 'helmet';<br>import cors from 'cors';<br>import mongoSanitize from 'express-mongo-sanitize';<br>import rateLimit from 'express-rate-limit';<br>import morgan from 'morgan';<br>// 1. Sentry request handler (must be first)<br>app.use(Sentry.Handlers.requestHandler());<br>// 2. Security headers<br>app.use(helmet());<br>// 3. CORS — explicit origin list only, never '*' with credentials<br>app.use(cors({<br>origin: env.CORS_ORIGINS.split(','),<br><!-- End of picture text -->

|`credentials: true,`<br> `methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],`<br>`}));`<br>_`// 4. Body parsing`_<br>`app.use(express.json({limit: '10kb' }));`_`// Limit body size`_<br>`app.use(express.urlencoded({extended: true }));`<br>_`// 5. NoSQL injection prevention — strips $ and . from req.body/query/params`_<br>`app.use(mongoSanitize());`<br>_`// 6. HTTP request logging (dev only)`_<br>`if (env.NODE_ENV === 'development') app.use(morgan('dev'));`<br>_`// 7. Global rate limit`_<br>`const globalLimiter = rateLimit({windowMs: 60_000, max: 100, standardHeaders:`<br>`true,legacyHeaders: false });`<br>`app.use('/api', globalLimiter);`<br>_`// 8. Strict auth-route rate limit`_<br>`const authLimiter = rateLimit({windowMs: 60_000, max: 10, skipSuccessfulRequests:`<br>`true });`<br>`app.use('/api/v1/auth', authLimiter);`<br>_`// 9. Routes`_<br>`app.use('/api/v1', router);`<br>_`// 10. Sentry error handler (before your error handler)`_<br>`app.use(Sentry.Handlers.errorHandler());`<br>_`// 11. Central error handler (always last)`_<br>`app.use(errorHandler);`<br>`````<br>`### Health & readiness (production hosts)`<br>`Platforms (Render, Railway, Kubernetes, load balancers) expect HTTP endpoints that`<br>`**do not require auth**.`<br>`- **`GET /health` (liveness)** — returns`200` if the process is up (no DB call).`<br>`Cheap and fast.`<br>`- **`GET /ready` (readiness, optional)** — returns`200` only if dependencies are`<br>`usable (e.g.`mongoose.connection.readyState === 1`); otherwise`503`.`|
|---|



```
Mount these **before** or **outside** heavy global middleware if needed so a bad
config does not block the health check from answering (or keep them minimal and
dependency-free on `/health` only).
Register **before** the global `/api` rate limiter if your provider hammers the
health path, or **exclude** `/health` and `/ready` from strict rate limits.
### Standard Error Response Shape
All errors across the entire API must follow this shape. Define it once, use it
everywhere.
```typescript
// All error responses:
{
 "success": false,
 "error": {
   "code": "ERROR_CODE",           // Machine-readable constant
   "message": "Human readable",    // Display to user
   "fields": {                     // Only present on VALIDATION_ERROR
     "email": ["Invalid email address"],
     "password": ["Must be at least 8 characters"]
   }
 }
}
// All success responses:
{
 "success": true,
 "data": { ... }                   // Resource or array
}
// Paginated success:
{
 "success": true,
 "data": [...],
 "pagination": {
   "total": 100,
   "page": 1,
   "limit": 20,
   "totalPages": 5
 }
}
```
```

```
### Ownership Check Helper
Use this in every single controller that accesses a resource by ID. Never trust
that a resource belongs to a user just because they're logged in.
```typescript
// src/utils/ownershipCheck.ts
import { Model, Types } from 'mongoose';
export async function assertOwnership<T>(
 ModelClass: Model<T>,
 resourceId: string,
 userId: string
): Promise<T> {
 const doc = await ModelClass.findOne({
   _id: new Types.ObjectId(resourceId),
   userId: new Types.ObjectId(userId)
 });
 if (!doc) {
   // Always 404, never 403 — don't confirm the resource exists
   const err = new Error('Resource not found') as any;
   err.statusCode = 404;
   err.code = 'NOT_FOUND';
   throw err;
 }
 return doc;
}
// Usage in any controller:
const item = await assertOwnership(Event, req.params.id, req.user._id);
```
### Timing-Safe Token Comparison
```typescript
// src/utils/tokenCompare.ts
import crypto from 'crypto';
export function safeCompare(a: string, b: string): boolean {
 if (a.length !== b.length) return false;
 return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
}
```
---
```

```
## 5. API Documentation Standard
Every endpoint in your project must be documented in this format. This section
defines the standard — fill it in for each module.
### Template (copy for each endpoint)
```
### METHOD /api/v1/<resource>/<action>
**Description:** One sentence describing what this does.
**Auth required:** Yes / No
**Minimum role:** owner / admin / member / public
#### Request
Headers:
 Authorization: Bearer <accessToken>   (if auth required)
 Content-Type: application/json
Path params:
 :id — MongoDB ObjectId of the resource
Query params:
 ?page=1&limit=20    — pagination
 ?filter=value       — filtering
Body:
 {
   "field": "value",       // Required. Description.
   "optionalField": "val"  // Optional. Default: null. Description.
 }
#### Response — 200 OK (GET, PATCH, DELETE)
 {
   "success": true,
   "data": { ... }
 }
#### Response — 201 Created (POST — new resource created)
 {
   "success": true,
   "data": {
     "_id": "64a1b2c3d4e5f6a7b8c9d0e1",
     ...resource fields
```

```
   }
 }
#### Response — 400 Validation Error
 {
   "success": false,
   "error": {
     "code": "VALIDATION_ERROR",
     "message": "Validation failed",
     "fields": { "field": ["Error message"] }
   }
 }
#### Response — 401 Unauthorized
 { "success": false, "error": { "code": "TOKEN_EXPIRED", "message": "Access token
expired" } }
#### Response — 403 Forbidden
 { "success": false, "error": { "code": "FORBIDDEN", "message": "Insufficient
permissions" } }
#### Response — 404 Not Found
 { "success": false, "error": { "code": "NOT_FOUND", "message": "Resource not
found" } }
#### Postman example
 Method: POST
 URL: {{baseUrl}}/api/v1/<resource>
 Body (raw JSON):
 {
   "field": "example value"
 }
 Pre-request script: (if needed)
 Tests: pm.test("Status 200", () => pm.response.to.have.status(200));
        pm.environment.set("resourceId", pm.response.json().data._id);
#### Use cases
 - Use case 1: When a manager creates X, they send this request.
 - Use case 2: When a user wants to Y, the frontend calls this.
#### Business rules
 - Rule 1: Field X must be unique per user.
 - Rule 2: Only the owner can set field Y to value Z.
```
```

<mark>`### Error Codes Master Reference`</mark> `| HTTP | Code | When to use | |------|------|-------------| | 400 | `VALIDATION_ERROR` | Zod validation failed on body/query/params | | 400 | `INVALID_REQUEST` | Logically invalid request (e.g. end before start) | | 400 | `CONFIRM_TEXT_MISMATCH` | Destructive action confirmation text wrong | | 401 | `UNAUTHORIZED` | No token provided | | 401 | `TOKEN_EXPIRED` | Access token expired — client should refresh | | 401 | `TOKEN_INVALID` | Token tampered or wrong secret | | 401 | `REFRESH_TOKEN_INVALID` | Refresh token not found or already rotated | | 403 | `FORBIDDEN` | Authenticated but wrong role | | 403 | `CANNOT_SELF_DEMOTE` | User tried to remove their own admin/owner role | | 404 | `NOT_FOUND` | Resource not found or doesn't belong to this user | | 409 | `CONFLICT` | Duplicate resource (unique field already exists) | | 429 | `RATE_LIMIT_EXCEEDED` | Too many requests in window | | 500 | `INTERNAL_ERROR` | Unhandled server error — check Sentry | --## 6. Backend Security Checklist Run through this before every production deployment. ### Environment & Configuration - All secrets in `.env` — zero secrets hardcoded in source - `.env` and all `.env.*` in `.gitignore` - Env validated with Zod at startup — app crashes on bad config - `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`` are different, each ≥64 chars `- `ENCRYPTION_KEY` is 32 random bytes (64 hex chars) — stored in env only - MongoDB connection string uses a restricted DB user (not root) - MongoDB Atlas IP allowlist configured — only your server IPs ### Authentication - Access tokens short-lived (15min), refresh tokens long-lived (7 days) - Access token sent in `Authorization` header only — never in URL - Refresh token stored in `HttpOnly; Secure; SameSite=Strict` cookie - Refresh tokens hashed with bcrypt before storing in DB - Refresh token rotation implemented — new token on every `/auth/refresh` call - Reused refresh token triggers full revocation for that user (breach signal) - `crypto.timingSafeEqual()` used for all token comparisons — no `===` - OAuth `state` parameter validated to prevent CSRF on callback` 

```
- Account lockout after N failed login attempts (5 attempts → 15 min lock)
- Session management: users can view and revoke active sessions
### API Security
- `helmet()` enabled — secure HTTP headers (CSP, XSS, clickjacking)
```

```
- `cors()` configured with explicit origin list — never `*` with credentials
```

```
- `express-mongo-sanitize()` in middleware chain — NoSQL injection prevention
- `express-rate-limit` on all routes — strict limits on auth endpoints
```

```
- `express.json({ limit: '10kb' })` — prevent payload size attacks
```

```
- Zod validation on every route that accepts body/query/params
```

```
- `assertOwnership()` used in every controller — no IDOR vulnerabilities
```

```
- All MongoDB queries filter by `userId` — cross-user data access impossible
```

```
- Soft-delete pattern — `isDeleted: false` filter on all queries
```

```
- Public endpoints (booking pages, invite accept) rate limited separately
```

```
### Data & Privacy
```

`-` Passwords hashed with bcrypt (cost factor ≥ 10) — never stored plain 

```
- Sensitive third-party tokens (Google OAuth tokens) encrypted with AES-256-GCM
```

```
- Invite tokens generated with `crypto.randomBytes(32)` — not sequential
```

```
- Invite errors return generic messages (prevent email enumeration)
```

```
- `DELETE /users/me` requires confirmation text — prevents accidental deletion
```

```
- `GET /users/me/export` endpoint exists (GDPR data portability)
```

```
- TTL indexes on ephemeral collections (invites, soft-deleted records, login
attempts)
```

```
- Text search index only on non-sensitive fields
```

```
### Infrastructure
- `GET /health` (liveness) implemented; `GET /ready` with DB check if your host
requires readiness
- Health/readiness routes excluded from aggressive rate limits if the platform
polls them often
- Winston structured logging in production — **no passwords, access/refresh tokens,
API keys, full card numbers, or raw PII** in log messages; redact or hash
identifiers where logs are needed for debugging
- Sentry error monitoring configured and tested — scrub sensitive data in
`beforeSend` / `denyUrls` as needed
- `npm audit` clean — zero high/critical vulnerabilities
- Dependabot or Snyk monitoring dependencies
- `npm ci` used in CI (not `npm install`)
- API versioning prefix (`/api/v1/`) in place
- Socket.io connections validated with JWT before joining any room
- HTTPS enforced in production — no HTTP
```

```
---
## 7. Frontend Architecture
### Axios Client Setup
```typescript
// src/lib/api/client.ts
import axios from 'axios';
import { tokenStore } from '../auth/tokenStore';
import { refreshClient } from './refreshClient';
export const client = axios.create({
 baseURL: import.meta.env.VITE_API_BASE_URL + '/api/v1',
 withCredentials: true,    // Send HttpOnly refresh cookie
 timeout: 10_000,
});
// Attach access token to every request
client.interceptors.request.use((config) => {
 const token = tokenStore.get();
 if (token) config.headers.Authorization = `Bearer ${token}`;
 return config;
});
// Single-flight refresh on 401 — prevents multiple simultaneous refresh calls
let isRefreshing = false;
let refreshQueue: Array<{ resolve: Function; reject: Function }> = [];
client.interceptors.response.use(
 (res) => res,
 async (error) => {
   const original = error.config;
   if (error.response?.status === 401 &&
       error.response?.data?.error?.code === 'TOKEN_EXPIRED' &&
       !original._retry) {
     original._retry = true;
     if (isRefreshing) {
       return new Promise((resolve, reject) => {
         refreshQueue.push({ resolve, reject });
       }).then(token => {
         original.headers.Authorization = `Bearer ${token}`;
         return client(original);
       });
```

```
     }
     isRefreshing = true;
     try {
       const { data } = await refreshClient.post('/auth/refresh');
       tokenStore.set(data.data.accessToken);
       refreshQueue.forEach(p => p.resolve(data.data.accessToken));
       refreshQueue = [];
       original.headers.Authorization = `Bearer ${data.data.accessToken}`;
       return client(original);
     } catch {
       refreshQueue.forEach(p => p.reject());
       refreshQueue = [];
       tokenStore.clear();
       window.location.href = '/login';
       return Promise.reject(error);
     } finally {
       isRefreshing = false;
     }
   }
   return Promise.reject(error);
 }
);
```
```typescript
// src/lib/api/refreshClient.ts — separate instance, no interceptors (prevents
infinite loop)
import axios from 'axios';
export const refreshClient = axios.create({
 baseURL: import.meta.env.VITE_API_BASE_URL + '/api/v1',
 withCredentials: true,
});
```
```typescript
// src/auth/tokenStore.ts — access token in MEMORY only, never localStorage
let _token: string | null = null;
export const tokenStore = {
 get: () => _token,
 set: (t: string) => { _token = t; },
 clear: () => { _token = null; },
};
```
### Auth Provider Pattern
```

```
```typescript
// src/auth/AuthProvider.tsx
import { createContext, useContext, useEffect, useState } from 'react';
import { client } from '../lib/api/client';
import { tokenStore } from './tokenStore';
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
 const [user, setUser] = useState(null);
 const [loading, setLoading] = useState(true);
 // Bootstrap: try to restore session on app load
 useEffect(() => {
   (async () => {
     try {
       // Try refresh first — if refresh cookie exists, we get a new access token
       const { data: refresh } = await refreshClient.post('/auth/refresh');
       tokenStore.set(refresh.data.accessToken);
       // Then fetch user profile
       const { data: me } = await client.get('/users/me');
       setUser(me.data);
     } catch {
       // No valid session — stay logged out
     } finally {
       setLoading(false);
     }
   })();
 }, []);
 return (
   <AuthContext.Provider value={{ user, loading, setUser }}>
     {loading ? <FullPageSpinner /> : children}
   </AuthContext.Provider>
 );
}
export const useAuth = () => useContext(AuthContext);
```
### Route Protection
```typescript
// src/components/RequireAuth.tsx
```

```
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
export function RequireAuth({ children }: { children: React.ReactNode }) {
 const { user, loading } = useAuth();
 const location = useLocation();
 if (loading) return <FullPageSpinner />;
 if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
 return <>{children}</>;
}
```
### TanStack Query Pattern
```typescript
// src/features/<resource>/api.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { client } from '../../lib/api/client';
// Read
export function useResources(params) {
 return useQuery({
   queryKey: ['resources', params],
   queryFn: () => client.get('/resources', { params }).then(r => r.data.data),
   staleTime: 1000 * 60 * 5,  // 5 minutes
 });
}
// Create
export function useCreateResource() {
 const qc = useQueryClient();
 return useMutation({
   mutationFn: (body) => client.post('/resources', body).then(r => r.data.data),
   onSuccess: () => qc.invalidateQueries({ queryKey: ['resources'] }),
 });
}
// Update
export function useUpdateResource() {
 const qc = useQueryClient();
 return useMutation({
   mutationFn: ({ id, ...body }) => client.patch(`/resources/${id}`, body).then(r
=> r.data.data),
   onSuccess: () => qc.invalidateQueries({ queryKey: ['resources'] }),
 });
```

- <mark>`}`</mark> _`// Delete`_ `export function useDeleteResource() { const qc = useQueryClient(); return useMutation({ mutationFn: (` _`id`_ `) => client.delete(`/resources/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: ['resources'] }),` 

- `}); } ``` --## 8. Frontend Security Checklist ### Token & Session Security - Access token stored in **memory only** (`tokenStore.ts`) — never `localStorage` or `sessionStorage` - Refresh token is HttpOnly cookie — JavaScript cannot read it - Single-flight refresh queue implemented — no duplicate refresh calls - On failed refresh → clear token store + redirect to login - OAuth callback route reads token from URL param then immediately clears the URL (`history.replaceState`) - No sensitive data (tokens, passwords, PII) logged to console in production ### XSS Prevention - Never use `dangerouslySetInnerHTML` without sanitizing with `DOMPurify` first - All user-generated content rendered as React text nodes (JSX `{}`) — not raw HTML - URLs from user input validated before use in `href` or `src` — only `http:` and `https:` - No direct `innerHTML` or `document.write()` usage - Content Security Policy (CSP) header set by backend helmet — verified working - `DOMPurify.sanitize()` used whenever rendering rich text or markdown ```typescript` _`// Safe rich text rendering pattern:`_ `import DOMPurify from 'dompurify'; const safeHTML = DOMPurify.sanitize(userContent, { ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'a', 'p', 'br'], ALLOWED_ATTR: ['href', 'target']` 

- `}); <div dangerouslySetInnerHTML={{ __html: safeHTML }} />` 

|`````<br>`### CSRF Protection`<br>`- All state-changing requests use JWT in`Authorization` header (not cookie) —`<br>`prevents CSRF by default`<br>`- If using cookie-based auth:`SameSite=Strict` cookie attribute set`<br>`- No state-changing logic triggered by GET requests`|
|---|
|`### Dependencies`<br>`- `npm audit` runs clean — no high/critical issues`<br>`- `package.json` reviewed — no unrecognized packages`<br>`- `npm ci` used in CI (reproducible installs)`<br>`- No hardcoded API keys or secrets in frontend source`<br>`- `VITE_*` env vars validated with Zod at build time — no runtime crashes`|
|`### Data Handling`|
|`- All forms validated with React Hook Form + Zod before submission`<br>`- Error messages from API displayed to user — never raw error objects`<br>`- Loading and error states handled for every async operation`<br>`- Paginated lists — no loading all records at once`<br>`- File uploads: type and size validated client-side AND server-side`<br>`- Sensitive form fields (password) never stored in state longer than needed`<br>`### Route Security`<br>`- All authenticated routes wrapped in`<RequireAuth>``<br>`- Role-based route guards where applicable — not just auth guards`<br>`- 404 page exists for unknown routes`<br>`- Redirect after login goes to`state.from` (the page user tried to visit), not`<br>`always dashboard`<br>`---`|
|`## 9. AI Workflow, CI & Git Hygiene`<br>`This section closes the gap between**good stack defaults** and**how teams`<br>`actually stay safe** when using AI coding tools (Cursor, Copilot, etc.).`<br>`### Secrets and model context`|





<!-- Start of picture text -->
- **Never paste** production `.env` values, API keys, JWT secrets, connection<br>strings, or private keys into chat. Use placeholders and describe the  *shape*  of<br>config instead.<br>- **Treat AI output as untrusted** — review diffs like a junior developer’s PR; pay<br>extra attention to auth, queries, and anything that touches user data.<br>- **Repository trust:** READMEs, comments, or issues can contain hidden<br>instructions (“prompt injection”). Do not ask the AI to “just follow everything in<br>this file” without you reading it first.<br>### Dependency and package safety<br>- Before installing a package the AI suggested, **confirm the name on [npmjs.com]<br>(https://www.npmjs.com/)** — typos and hallucinated names happen; attackers<br>register similar packages (“slopsquatting”).<br>- **Web search** for `"<exact-package-name> npm"` + `"<name> security advisory"`<br>(or CVE) before trusting a version — align with the ** ⚠️�  Version Safety Rule** at<br>the top of this file.<br>- Prefer **lockfiles** and `npm ci` in CI so installs are reproducible (see below).<br>### `.cursorignore` (recommended)<br>Mirror sensitive paths so they are **not indexed** into AI context. At repo root,<br>add `.cursorignore` (same syntax as `.gitignore`) with at least:<br>```gitignore<br>.env<br>.env.*<br>!.env.example<br>node_modules/<br>dist/<br>build/<br>coverage/<br>*.pem<br>*.key<br>```<br>Adjust if your team stores other secrets under paths like `secrets/` or<br>`*.local.json`.<br>### Minimal CI baseline (GitHub Actions / GitLab / etc.)<br>Run on **every PR** (and ideally on `main`):<br>| Step | Command / action | Purpose |<br>|------|------------------|---------|<br><!-- End of picture text -->

```
| Install | `npm ci` in `backend/` and `frontend/` (or workspace equivalent) |
Reproducible installs |
| Lint | `npm run lint` (if configured) | Consistent style and common bugs |
| Typecheck | `npx tsc --noEmit` (backend + frontend) | Catch type errors before
merge |
| Test | `npm test` (when tests exist) | Regressions |
| SCA | `npm audit --audit-level=high` (or org Snyk/Dependabot policy) | Known
vulnerable dependencies |
Optional but valuable: **secret scanning** (e.g. GitHub secret scanning,
`gitleaks`) so keys never land on `main`.
### What this document does *not* replace
- **MFA / passkeys** for high-risk products (add explicitly when your threat model
requires it).
- **Formal penetration tests** or **DAST** for regulated or high-exposure systems.
- **Legal/compliance** (DPAs, subprocessors, retention policies) — beyond the GDPR
export checklist elsewhere.
---
## 10. Postman & Testing Guide
### Collection Setup
1. Import `backend/postman/collection.json` into Postman
2. Import `backend/postman/environment.json` and set:
 - `baseUrl`: `http://localhost:5000`
 - Leave token variables empty — pre-request scripts fill them
### Run Order (adapt for your domain)
```
Step 1: POST /auth/register          → creates user account
Step 2: POST /auth/login             → sets refresh cookie + returns access token
Step 3: GET  /users/me               → verifies auth works
Step 4: POST /<primary-resource>     → create your main resource
Step 5: GET  /<primary-resource>     → list resources
Step 6: PATCH /<primary-resource>/:id → update resource
Step 7: DELETE /<primary-resource>/:id → delete resource
Step 8: POST /auth/refresh           → verify token refresh works
Step 9: POST /auth/logout            → verify cookie cleared
Step 10: GET /users/me               → verify 401 after logout
```
```

```
### Pre-Request Script Template
```javascript
// Add to collection root pre-request script:
// Automatically refreshes access token if expired
const tokenExpiry = pm.environment.get('tokenExpiry');
const now = Date.now();
if (tokenExpiry && now >= parseInt(tokenExpiry)) {
   pm.sendRequest({
       url: pm.environment.get('baseUrl') + '/api/v1/auth/refresh',
       method: 'POST',
       header: { 'Content-Type': 'application/json' },
   }, function (err, res) {
       if (!err && res.code === 200) {
           const token = res.json().data.accessToken;
           pm.environment.set('accessToken', token);
           pm.environment.set('tokenExpiry', Date.now() + 14 * 60 * 1000); // 14
min
       }
   });
}
```
### Test Script Template
```javascript
// Add to each endpoint's Tests tab:
// 1. Assert status
pm.test("Status is 200", () => pm.response.to.have.status(200));
// 2. Assert response shape
pm.test("Response has success: true", () => {
   const json = pm.response.json();
   pm.expect(json.success).to.be.true;
   pm.expect(json.data).to.exist;
});
// 3. Save IDs for subsequent requests
const json = pm.response.json();
if (json.data?._id) {
   pm.environment.set('resourceId', json.data._id);
```



<!-- Start of picture text -->
}<br>// 4. Save access token after login<br>if (json.data?.accessToken) {<br>pm.environment.set('accessToken', json.data.accessToken);<br>pm.environment.set('tokenExpiry', Date.now() + 14 * 60 * 1000);<br>}<br>```<br>### Testing All Response Scenarios<br>For every endpoint, test at minimum:<br>| Test                   | How to trigger                              |<br>| ---------------------- | ------------------------------------------- |<br>| Happy path (200/201)   | Valid request                               |<br>| Validation error (400) | Missing required field                      |<br>| Unauthorized (401)     | Remove Authorization header                 |<br>| Token expired (401)    | Use expired token                           |<br>| Forbidden (403)        | Use account with wrong role                 |<br>| Not found (404)        | Use non-existent or other user's ID         |<br>| Rate limited (429)     | Send 11+ requests in 1 minute on auth route |<br>| Conflict (409)         | Create duplicate unique resource            |<br>---<br>## 11. Master Prompts<br>### 11.1 Full-Stack Bootstrap Prompt<br>Copy, fill in the `<PLACEHOLDERS>`, and paste into your AI assistant:<br>```<br>Build a production-ready full-stack app with TypeScript.<br>Industry: <YOUR_INDUSTRY><br>Primary resources: <RESOURCE_1>, <RESOURCE_2>, <RESOURCE_3><br>(e.g. "healthcare scheduling: appointments, patients, doctors")<br>── Backend ──────────────────────────────────────────────────────────────<br>- Monorepo: backend/ (Express 5 + Mongoose + TypeScript) and frontend/ (Vite +<br>React + TypeScript)<br><!-- End of picture text -->

```
- Before writing any package.json: **web search** each dependency for latest stable
+ security advisories, then confirm with `npm show <pkg> version` — never copy
versions from this doc
- Structure: src/config/env.ts (Zod, crash on bad config), db.ts, app.ts, server.ts
 Modules under src/modules/<resource>/ with model + routes + controller + service +
schema
- Auth: Google OAuth + email/password; JWT access (15min) in JSON response;
 refresh (7d) in HttpOnly; Secure; SameSite=Strict cookie; rotation with hashed
refresh token
 in User model; logout clears cookie + DB entry; Google OAuth only when env vars
exist
- Security middleware (in this order): Sentry request handler, helmet, cors
(explicit origins),
 express.json({limit:'10kb'}), express-mongo-sanitize, rate-limit, requireAuth,
validate, roleGuard
- All errors follow: { success: false, error: { code, message, fields? } }
- All success responses follow: { success: true, data: {...} }
- Use assertOwnership() helper in every controller — always 404 never 403 on wrong
user
- crypto.timingSafeEqual() for all token comparisons
- Zod validation on every route body/query/params
- Winston structured logging in production — never log passwords, tokens, API keys,
or raw PII; Sentry with sensitive data scrubbing
- node-cron for background jobs (if needed for the domain)
- Socket.io for real-time updates with JWT auth guard on connection
- AES-256-GCM encryption for any sensitive third-party tokens stored in DB
- GET /health (liveness) and GET /ready (readiness, Mongo connected); exclude from
strict rate limits if the host polls often
── Frontend ─────────────────────────────────────────────────────────────
- Validate VITE_API_BASE_URL and all VITE_* vars with Zod in src/lib/env.ts
- Axios instance with withCredentials:true; single-flight refresh interceptor on
401
 using a separate refreshClient (no interceptors) to prevent infinite loops
- Access token in memory only (tokenStore.ts) — never localStorage or
sessionStorage
- AuthProvider bootstraps session on load via POST /auth/refresh then GET /users/me
- RequireAuth wrapper for all protected routes
- TanStack Query for all server state; invalidate on mutation
- React Hook Form + Zod for all forms
- DOMPurify for any user-generated HTML content
- Error boundary at root level
- Domain-specific UI: <YOUR_DOMAIN_UI_LIBRARY>
```

```
── Deliverables ─────────────────────────────────────────────────────────
```

```
1. .env.example for both backend and frontend with comments
2. Root .gitignore (and package roots if split) — node_modules/, .env*, keys,
dist/build; only .env.example for secrets template; lockfile committed
3. .cursorignore at repo root mirroring sensitive paths (.env*, node_modules, dist,
keys) per Section 9
4. README with setup instructions (install, seed, run) + minimal CI instructions
(npm ci, typecheck, test, npm audit) or a .github/workflows CI file
5. Postman collection + environment JSON under backend/postman/
6. TypeScript strict mode tsconfig.json for backend (and frontend)
7. Full API documentation for each endpoint following the template in
PROJECT_BLUEPRINT.md
```
### 11.2 Backend-Only Prompt
```
Build a production-ready Express 5 + TypeScript + MongoDB backend.
Domain: <YOUR_DOMAIN>
Resources: <RESOURCE_1>, <RESOURCE_2>
Before writing package.json: web search (latest + CVE/advisory) for each
dependency, confirm with `npm show`; do not use hardcoded versions from any
blueprint.
Requirements:
- Zod-validated env at startup — crash if misconfigured
- Email/password + optional Google OAuth (Passport, only when env vars set)
- JWT access (15min) + refresh (7d) in HttpOnly cookie with rotation and breach
detection
- Security: helmet, cors (explicit list), express-mongo-sanitize, express-rate-
limit
- assertOwnership() in every controller — 404 not 403 for wrong user
- crypto.timingSafeEqual() for token comparisons
- bcryptjs for passwords (cost 10+) and hashed refresh tokens
- Zod on every route; consistent { success, error: {code, message, fields} } shape
- Winston logging in production — no passwords, tokens, or raw PII in logs; Sentry
error monitoring with scrubbing
- GET /health + GET /ready (DB connectivity for ready)
- Soft delete pattern (isDeleted + deletedAt) on primary resources
- Full-text search on primary resource (MongoDB text index)
- Pagination on all list endpoints (?page&limit)
- Socket.io with JWT auth guard for real-time updates
```

```
Deliver: .env.example, README, Postman collection, full endpoint documentation per
resource
```
### 11.3 Security Hardening Only Prompt
```
Audit and harden this Node.js + Express + MongoDB API for production.
Check and implement if missing:
1. express-mongo-sanitize — NoSQL injection
2. express-rate-limit — per-route (strict on auth, general on API, public on
booking/invite)
3. helmet() — all security headers
4. CORS with explicit origin list from env — no wildcard
5. express.json({ limit: '10kb' }) — body size limit
6. All DB queries filtered by userId — no IDOR
7. assertOwnership() helper — 404 not 403 on wrong user
8. crypto.timingSafeEqual() — all token comparisons
9. Refresh token: bcrypt hash in DB, rotate on use, revoke all on reuse
10. Account lockout: track failed attempts, lock after 5 for 15 min (TTL index)
11. Generic error messages on invite/auth — no email enumeration
12. AES-256-GCM for sensitive tokens stored in DB
13. Zod validation on every route body/query/params
14. TTL indexes: soft-deleted records, expired invites, login attempts
15. Winston + Sentry in production
16. npm audit — fix all high/critical before deploying
17. Socket.io JWT guard on connection before any room join
18. GDPR: GET /users/me/export endpoint
19. GET /health (liveness) + GET /ready (readiness); tune rate limits so health
checks are not throttled
20. Log redaction — no secrets or full PII in Winston; configure Sentry beforeSend
scrubbing
21. .gitignore verified — .env*, node_modules, dist, keys never tracked;
only .env.example committed
22. Optional: .cursorignore for AI indexing (Section 9)
```
### 11.4 Frontend Security Hardening Prompt
```
Audit and harden this React + TypeScript + Axios frontend for production.
Check and implement if missing:
1. Access token in memory only (tokenStore) — remove any localStorage usage
```

```
2. Single-flight refresh interceptor — no duplicate refresh calls
3. Separate refreshClient without interceptors — prevent refresh loops
4. DOMPurify on all dangerouslySetInnerHTML usage
5. URL validation before href/src — only http: and https:
6. All forms validated with React Hook Form + Zod before submit
7. Error boundary at root level
8. RequireAuth on all protected routes
9. OAuth callback clears token from URL immediately after reading
10. No console.log of tokens or sensitive data (strip in production)
11. npm audit clean
12. VITE_* env vars validated with Zod at build time
13. Loading + error states for every async operation
14. Paginated lists — no unbounded data fetching
15. File uploads validated client-side (type + size) before sending
```
---
## 12. Domain Add-On Prompts
These are short add-ons to append to the master prompt for specific industries.
Replace the generic UI library reference with the domain-specific one.
### Scheduling / Calendar
```
Domain UI: FullCalendar React (dayGridMonth + timeGridWeek + timeGridDay +
interaction plugin)
Resources: events (4 types: event/task/out_of_office/appointment), calendars,
reminders, teams
Special features:
- RRule (RFC 5545) for recurrence; rrule.js on both server and client
- Event edit modes: "this" / "this_and_following" / "all"
- date-fns-tz for UTC ↔ user timezone conversion; all dates stored as UTC
- Team availability: free/busy query with calendarVisibility (full/busy_only/none)
- Slot-finder: interval-merge algorithm to find common free windows
- Web Push notifications via Service Worker + VAPID keys
- node-cron: poll reminders every 60s, fire push/email on triggerAt <= now
```
### E-Commerce / Marketplace
```
Domain UI: Product grids, cart, checkout flow
```

```
Resources: products, orders, carts, reviews, categories
```

```
Special features:
- Stripe payment integration (server-side intent creation — never handle card data
directly)
- Order state machine: pending → confirmed → shipped → delivered → refunded
- Inventory tracking with optimistic locking (prevent oversell)
- Image uploads via Cloudinary (client gets signed upload URL from server)
- Price stored in smallest currency unit (cents) — never floats
```
### Project Management / CRM
```
Domain UI: Kanban board (react-beautiful-dnd or @dnd-kit/core)
Resources: projects, tasks, boards, columns, comments, attachments
Special features:
- Drag-and-drop position ordering (use fractional indexing — never integer
positions)
- @mentions in comments (notify mentioned users via email/push)
- File attachments via pre-signed S3 URLs
- Activity log per project (who changed what, when)
- Webhook delivery for external integrations
```
### Analytics / Dashboard
```
Domain UI: Chart.js or Recharts for charts; react-grid-layout for dashboard widgets
Resources: dashboards, widgets, data_sources, reports
Special features:
- Aggregation pipelines in MongoDB for metric computation
- Date range filtering with timezone-aware bucketing
- Cache computed metrics in Redis (or MongoDB with TTL) — don't compute on every
request
- CSV/Excel export endpoints
- Scheduled report delivery via email (node-cron + nodemailer)
```
### Social / Community
```
Domain UI: Infinite scroll lists, comment threads, notification center
Resources: posts, comments, likes, follows, notifications
Special features:
- Cursor-based pagination (not page/offset — works with real-time inserts)
```



<!-- Start of picture text -->
- Fan-out on write vs fan-out on read for notification delivery (choose based on<br>scale)<br>- Content moderation: soft-delete + report flag + admin review queue<br>- Rate limit post creation separately from reads<br>- Full-text search with MongoDB Atlas Search or Elasticsearch<br>```<br>---<br>## 13. Document Maintenance<br>This document reflects **processes** that stay valid over time; **dependency<br>numbers are never authoritative** here.<br>**When to update this file:**<br>- When you add a new integration (payments, file storage, email provider, maps) →<br>add its env vars to both `.env.example` files and to the env Zod schema, then add a<br>domain add-on prompt in Section 12<br>- When you change auth strategy (e.g. add MFA, switch to Passkeys) → update Section<br>6 checklist and Section 11 prompts<br>- When you change AI/CI/git hygiene practices → update Section 9<br>- When a **CVE** is published for a dependency you use → rotate secrets if<br>affected, upgrade to a **patched** release (verify via search + `npm audit`),<br>document the incident in your own changelog — do not add long-lived version pins to<br>this file<br>- When deploying to a new hosting provider → re-verify cookie `Secure` flag, CORS<br>origins, and HTTPS enforcement<br>**Security review triggers:**<br>- Any change to cookie domain, `SameSite`, or `Secure` attributes<br>- Any change to CORS `origin` list<br>- Any change to OAuth redirect URLs<br>- Any new public endpoint (no auth) — add to rate-limit config<br>**AI assistant instruction:**<br>When using this document as context, follow the ** ⚠️�  Version Safety Rule** at the<br>top: **web search** for each dependency (`"<pkg> npm latest version"`, `"<pkg><br>CVE"` / advisory), confirm with **`npm show <pkg> version`** when the shell is<br>available, state what you verified in your answer, and **never** copy semver<br>literals from this file into `package.json`.<br>---<br><!-- End of picture text -->

```
*Industry-agnostic. Adapt the domain add-ons in Section 12 for your use case.*
```

```
MCP Format (MongoDB & Postman)
```

```
{
  "mcpServers": {
    "MongoDB": {
      "command": "npx",
      "args": [
        "-y",
        "mongodb-mcp-server",
        "--connectionString",
        "mongodb+srv://<username>:<password>@<cluster>.mongodb.net/<dbname>"
      ]
    },
    "Postman": {
      "url": "https://mcp.postman.com/mcp"
    }
  }
}
```

