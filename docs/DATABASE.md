# ROMA — Database Design

> Status: Phase 2 authentication collections implemented. Business collections
> planned for Phases 3–7.

Database: MongoDB (local dev) / MongoDB Atlas. ODM: Mongoose 9.

## Collections

| Collection | Purpose | Phase | Status |
| --- | --- | --- | --- |
| `owners` | Single owner account | 2 | Implemented |
| `devices` | Known/approved/revoked devices | 2 | Implemented |
| `loginrequests` | Pending device approval requests | 2 | Implemented |
| `sessions` | Owner refresh sessions | 2 | Implemented |
| `loginlogs` | Security/login activity per owner | 2 | Implemented |
| `notifications` | In-app owner notifications | 6 | Planned |
| `properties` | House information | 3 | Planned |
| `rentalunits` | Ground-floor / first-floor units | 3 | Planned |
| `tenants` | Tenant profiles | 3 | Planned |
| `tenancies` | Tenant ↔ unit rental agreements | 3 | Planned |
| `rentinvoices` | Monthly rent obligations | 4 | Planned |
| `payments` | Recorded payments + receipts | 4 | Planned |
| `paymentallocations` | Payment distribution across months | 4 | Planned |
| `rentincreasepolicies` | Scheduled rent increases | 6 | Planned |
| `renthistory` | Historical rent amounts | 6 | Planned |
| `deposits` | Security deposit records | 7 | Planned |
| `expenses` | Property expenses | 7 | Planned |
| `auditlogs` | Business change history | 8 | Planned |
| `settings` | Application preferences | 6 | Planned |

## Implemented models (Phase 2)

### `owners`

| Field | Type | Notes |
| --- | --- | --- |
| `ownerKey` | String | Required, unique, immutable, default `'owner'` — singleton guard |
| `name` | String | 2–120 chars |
| `email` | String | Unique, lowercase |
| `passwordHash` | String | bcrypt cost 12 |
| `recoveryKeyHash` | String | bcrypt cost 12; raw 64-hex key never stored |
| `failedLoginAttempts` | Number | Reset on success/lock; lock at 5 |
| `lockUntil` | Date \| null | 15 minutes from 5th failure |
| `lastLoginAt` | Date \| null | |

### `devices`

| Field | Type | Notes |
| --- | --- | --- |
| `ownerId` | ObjectId → owners | Indexed |
| `deviceId` | String | Client-generated persistent UUID (`^[A-Za-z0-9_-]{8,128}$`) |
| `name` | String | Friendly name / parsed UA |
| `userAgent`, `platform`, `ip` | String | Metadata |
| `status` | Enum | `pending` / `approved` / `rejected` / `revoked` |
| `approvedAt`, `revokedAt`, `lastActiveAt` | Date \| null | |

Indexes: unique `{ ownerId, deviceId }`; `{ ownerId, status }`.

### `loginrequests`

| Field | Type | Notes |
| --- | --- | --- |
| `ownerId` | ObjectId → owners | |
| `deviceId`, `deviceName`, `userAgent`, `platform`, `ip` | String | Requesting device metadata |
| `status` | Enum | `pending` / `approved` / `rejected` / `expired` |
| `expiresAt` | Date | TTL index (`expireAfterSeconds: 0`) + checked in services |
| `decidedAt`, `decidedByDeviceId` | Date / String | Decision audit |

Indexes: `{ ownerId, status, expiresAt }`; TTL on `expiresAt`.

### `sessions`

| Field | Type | Notes |
| --- | --- | --- |
| `ownerId` | ObjectId → owners | |
| `deviceId`, `deviceName`, `userAgent`, `ip` | String | Device snapshot |
| `refreshTokenHash` | String | bcrypt cost 10 hash of full refresh JWT |
| `expiresAt` | Date | TTL index (`expireAfterSeconds: 0`) |
| `revokedAt` | Date \| null | Explicit revocation / rotation |
| `replacedBySessionId` | ObjectId \| null | Set when rotated — distinguishes rotation reuse from explicit revocation |
| `lastUsedAt` | Date \| null | |

Indexes: `{ ownerId, revokedAt }`; TTL on `expiresAt`.

**Rotation/reuse rule:** A refresh token for a session with `revokedAt` and
`replacedBySessionId` set is treated as rotation reuse and revokes all active
sessions of the owner. Sessions revoked explicitly (logout, sign out others,
device revocation, password change, recovery) have no `replacedBySessionId` and
simply return `401 REFRESH_TOKEN_INVALID` without affecting other sessions.

### `loginlogs`

| Field | Type | Notes |
| --- | --- | --- |
| `ownerId` | ObjectId → owners | |
| `event` | Enum | `setup_completed`, `login_success`, `login_failed`, `login_pending`, `device_approved`, `device_rejected`, `device_blocked`, `device_revoked`, `logout`, `refresh_reuse_detected`, `password_changed`, `recovery_key_rotated`, `recovery_failed`, `account_recovered`, `sessions_revoked` |
| `deviceId`, `deviceName`, `ip`, `userAgent`, `detail` | String | Context, no secrets |

Index: `{ ownerId, createdAt }`.

## Entity relationships (implemented + planned)

```text
Owner (single)
  ├── Devices / LoginRequests / Sessions / LoginLogs
  ├── Settings / Notifications / AuditLogs
  └── Property (double-storey house)
        └── RentalUnit (ground floor, first floor)
              └── Tenancy (tenant + unit + agreement)
                    ├── RentInvoice (one per billing month)
                    │     └── PaymentAllocation → Payment
                    ├── RentIncreasePolicy → RentHistory
                    └── Deposit
```

## Financial rules

- Store money as integer paisa (`amountPaisa`), never floating point.
- One rent invoice per tenancy per billing month (compound unique index:
  `tenancyId + billingMonth`).
- Billing month stored explicitly as `YYYY-MM`, not inferred from timestamps.
- Payments immutable in effect; corrections, reversals and refunds are recorded
  with reason and history — records never silently disappear.
- Allocations must not exceed the payment amount or duplicate an invoice
  allocation.
- Security deposits are liabilities, not income.
- Historical rent amounts are preserved; increases only affect future invoices.
- All timestamps stored in UTC, displayed in Asia/Karachi.
- Every owner-scoped document carries `ownerId`; queries always filter by it.
- Soft delete/archive for units/tenants; historical records remain queryable.

## Backup requirements (PRD §17)

- Automated daily Atlas backups where supported.
- Manual owner data export (Phase 8).
- Backup status monitoring and failure alerts.
- Periodic restoration verification.
- Historical financial records preserved; PDFs are not a backup substitute.
