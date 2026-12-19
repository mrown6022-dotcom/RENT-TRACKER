# ROMA — API Reference

Base URL (local): `http://localhost:5000`
Versioned prefix: `/api/v1`

Every response uses the standard envelope:

```json
{ "success": true, "data": {} }
```

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human readable message",
    "fields": { "field": ["Validation message"] }
  }
}
```

`fields` appears only on `VALIDATION_ERROR` / duplicate-key conflicts.

## Authentication model

- **Access token:** JWT, default TTL 15 minutes, sent as
  `Authorization: Bearer <token>`. Returned in the JSON body and held in memory
  by the SPA.
- **Refresh token:** JWT, default TTL 7 days, set as cookie `roma_refresh`
  (`HttpOnly`, `SameSite` from `COOKIE_SAME_SITE` default `strict`, `Secure` in
  production, `Path=/api/v1/auth`, `Max-Age` = refresh TTL). Rotated on every
  `/auth/refresh`.
- **Protected endpoints** require a valid access token AND a live session AND an
  approved device; revocation takes effect immediately.
- **CSRF:** `/auth/refresh` and `/auth/logout` reject a present `Origin` header
  not listed in `CORS_ORIGINS` with `403 FORBIDDEN`.
- **Rate limits:** global `/api` 100 req/min; `/api/v1/auth/*` 10 failed
  req/min (`skipSuccessfulRequests`). Rate-limit responses are `429
  RATE_LIMIT_EXCEEDED` with `Retry-After: 60`.

Common error codes: `VALIDATION_ERROR` (400), `INVALID_REQUEST` (400),
`UNAUTHORIZED` / `TOKEN_EXPIRED` / `TOKEN_INVALID` (401), `FORBIDDEN` (403),
`NOT_FOUND` (404), `CONFLICT` (409), `PAYLOAD_TOO_LARGE` (413),
`RATE_LIMIT_EXCEEDED` (429), `SERVICE_UNAVAILABLE` (503), `INTERNAL_ERROR` (500).

## Health

### GET /health
Liveness probe; no auth, no DB dependency, excluded from rate limiting.
**200** `{ "status": "ok", "uptime": 42, "timestamp": "..." }`

### GET /ready
Readiness probe; no auth. **200** `{ "status": "ready" }` when MongoDB is
connected, else **503** `SERVICE_UNAVAILABLE`.

### GET /api/v1/unknown
**404** `{ "success": false, "error": { "code": "NOT_FOUND", "message": "Route GET /api/v1/unknown not found" } }`

### Payload > 10 kB
**413** `PAYLOAD_TOO_LARGE`.

---

## Auth module — `/api/v1/auth` (Phase 2, implemented)

### GET /auth/setup-status
**Auth:** public. **200** `{ "setupRequired": true }` — false once the single
owner exists.

### POST /auth/register
Create the single owner + initial approved device; closes setup.
**Auth:** public + `setupToken` must match `SETUP_TOKEN` (constant-time).
**Body:** `{ name, email, password, setupToken, device: { id, name? } }`
- `password`: 10–128 chars, at least one letter and one digit.
- `device.id`: 8–128 chars `[A-Za-z0-9_-]`.
**201** `{ owner, device, accessToken, recoveryKey }` + sets refresh cookie.
`recoveryKey` is a 64-hex one-time key; only its bcrypt hash is stored.
**Errors:** 400 `VALIDATION_ERROR`; 403 `FORBIDDEN` invalid setup token;
409 `CONFLICT` owner already exists.

### POST /auth/login
Authenticate with password; approved device gets tokens, new device becomes pending.
**Auth:** public. **Body:** `{ email, password, device: { id, name? } }`
- **200 (approved device)** `{ status: "authenticated", owner, device, accessToken }` + refresh cookie.
- **202 (new device)** `{ status: "pending", pendingToken, request: { id, expiresAt }, device }` — no access/refresh tokens. Request expires in 24h; `pendingToken` is a 24h JWT (`type: device_pending`).
- **401** `INVALID_CREDENTIALS` "Invalid email or password" (unknown email or bad password).
- **403** `DEVICE_BLOCKED` when password is correct but device is `rejected`/`revoked`.
- **429** `ACCOUNT_LOCKED` after 5 failed passwords for 15 minutes.
- **400** `VALIDATION_ERROR`.

### POST /auth/refresh
Rotate refresh session.
**Auth:** `roma_refresh` cookie + trusted `Origin` if present.
**200** `{ accessToken }` + rotated cookie.
**Errors (all clear the cookie):** 401 `REFRESH_TOKEN_INVALID`; 403
`DEVICE_BLOCKED` if the device is no longer approved.
Business rules: each refresh creates a new `Session`, revokes the old one and
sets `replacedBySessionId`. Replaying a rotated (superseded) token revokes all
active sessions and logs `refresh_reuse_detected`. Explicitly revoked sessions
(logout, sign-out-others, device revocation, password change, recovery) simply
fail without touching other sessions.

### POST /auth/logout
Revoke current session if a valid refresh cookie is present; always clears cookie.
**Auth:** cookie + trusted `Origin`. **200** `{ "loggedOut": true }`.

### GET /auth/device-status
Poll a pending login request.
**Auth:** `Authorization: Bearer <pendingToken>`. **200** `{ "status": "pending" | "approved" | "rejected" | "expired" }`.
Invalid/expired pending token → 401 `TOKEN_EXPIRED`/`TOKEN_INVALID`.

### POST /auth/recover
Recover account with recovery key; resets password, rotates recovery key,
revokes ALL sessions + ALL approved devices, rejects pending requests, approves
the recovering device.
**Auth:** public. **Body:** `{ email, recoveryKey, newPassword, device: { id, name? } }`
**200** `{ owner, device, accessToken, recoveryKey }` + refresh cookie.
**Errors:** 400 validation; 401 `RECOVERY_FAILED` "Invalid recovery details"
(unknown email or bad key; bad key logged as `recovery_failed`).

### GET /auth/sessions
**Auth:** owner. **200** array of active sessions: `{ id, deviceId, deviceName, ip, createdAt, lastUsedAt, expiresAt, current }`.

### DELETE /auth/sessions/:id
Revoke another session. **200** `{ revoked: true }`.
**Errors:** 400 `CANNOT_REVOKE_CURRENT_SESSION`; 404 `NOT_FOUND`.

### POST /auth/logout-others
Revoke every active session except current. **200** `{ revokedCount }`.

---

## Owner module — `/api/v1/owner` (Phase 2, implemented, auth required)

Owner DTO: `{ id, name, email, lastLoginAt, createdAt }`.

### GET /owner/me
**200** owner DTO.

### PATCH /owner/me
**Body:** `{ name, email }`. **200** updated owner DTO.
**Errors:** 400 validation; 409 `CONFLICT` duplicate email.

### POST /owner/change-password
**Body:** `{ currentPassword, newPassword }` (new password policy same as register).
**200** `{ changed: true }`. Revokes every other session of the owner; current
session stays active. **Errors:** 400 `INVALID_PASSWORD` current incorrect; 400 validation.

### POST /owner/recovery-key
**Body:** `{ password }`. Verifies password, issues a new 64-hex recovery key
(shown once), invalidates previous key.
**200** `{ recoveryKey }`. **Errors:** 400 `INVALID_PASSWORD`.

---

## Devices module — `/api/v1/devices` (Phase 2, implemented, auth required)

Device DTO: `{ id, deviceId, name, platform, status, ip, approvedAt, revokedAt, lastActiveAt, createdAt }`.

### GET /devices
**200** array of non-pending devices with `current: boolean`.

### DELETE /devices/:id
Revoke a device: sets `revoked`, revokes its sessions, rejects its pending
requests, logs `device_revoked`. Idempotent.
**200** `{ revoked: true }`. **Errors:** 400
`CANNOT_REVOKE_CURRENT_DEVICE`; 404 `NOT_FOUND`.

### GET /devices/activity?limit=50
Login/security activity (max 100). **200** array of
`{ id, event, deviceId, deviceName, ip, detail, createdAt }`.

## Device requests module — `/api/v1/device-requests` (Phase 2, implemented, auth required)

Login request DTO: `{ id, deviceId, deviceName, platform, ip, status, expiresAt, createdAt }`.

### GET /device-requests
**200** unexpired pending requests (oldest first).

### GET /device-requests/count
**200** `{ count }`.

### POST /device-requests/:id/approve
Atomically claims a pending request and approves (or creates) the device;
other pending requests for the same device are rejected; logs `device_approved`.
**200** `{ request, device }`. **Errors:** 404; 409 `CONFLICT` already handled;
410 `REQUEST_EXPIRED` (expired request is marked expired).

### POST /device-requests/:id/reject
Atomically claims a pending request, marks device rejected (if not already
approved/rejected), logs `device_rejected`.
**200** `{ request, device | null }`. **Errors:** 404; 409 `CONFLICT`; 410 `REQUEST_EXPIRED`.

---

## Planned modules (Phases 3–8)

| Module | Base endpoint | Phase |
| --- | --- | --- |
| Property | `/api/v1/property` | 3 |
| Rental units | `/api/v1/units` | 3 |
| Tenants | `/api/v1/tenants` | 3 |
| Tenancies | `/api/v1/tenancies` | 3 |
| Monthly rent | `/api/v1/rent-invoices` | 4 |
| Payments | `/api/v1/payments` | 4 |
| Rent increases | `/api/v1/rent-increases` | 6 |
| Deposits | `/api/v1/deposits` | 7 |
| Expenses | `/api/v1/expenses` | 7 |
| Notifications | `/api/v1/notifications` | 6 |
| Reports | `/api/v1/reports` | 7 |
| Dashboard | `/api/v1/dashboard` | 5 |
| Settings | `/api/v1/settings` | 6 |
| Activity history | `/api/v1/activity` | 8 |
| Backup | `/api/v1/backup` | 8 |
