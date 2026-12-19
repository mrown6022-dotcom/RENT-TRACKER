# ROMA — Rent Owner Management App

**Product Requirements Document (PRD)**
Version 1.0 · Committed copy (cleaned) of the project PRD

| Project detail | Specification |
| --- | --- |
| Project name | ROMA – Rent Owner Management App |
| Application type | Private rent tracking web application |
| Property type | Double-storey residential house |
| Primary user | Property owner |
| User accounts | Single owner only |
| Architecture | MERN + TypeScript |
| Database | MongoDB Atlas |
| Deployment | Cloud |
| Currency | PKR (Pakistani Rupees) |
| Payment method | Manual payment recording |
| Design | Modern, premium, responsive dashboard |
| PRD version | 1.0 |

This PRD follows the Full-Stack Project Blueprint & Prompt Sheet – MERN + TypeScript (modular architecture, documentation, testing and development workflow standards).

---

## 1. Project overview

ROMA is a private, advanced rent management application for a house owner who rents out portions of a double-storey house.

The owner can:

- Manage ground-floor and first-floor rental units.
- Track tenants and their monthly rent.
- Identify paid, unpaid, partially paid and overdue rent.
- Receive automatic rent reminders.
- Configure automatic rent increases.
- Generate monthly and yearly rent reports.
- Maintain historical payment records.
- Approve or reject login requests from new devices.
- Access the application from mobile, tablet and desktop.
- Maintain reliable financial records and backups.

The application replaces manual notebooks, spreadsheets and paper-based rent tracking.

## 2. Project objectives

- Make monthly rent collection simple.
- Eliminate confusion about unpaid rent.
- Automatically calculate outstanding balances.
- Maintain accurate payment history.
- Reduce forgotten rent collection dates.
- Protect private tenant and financial information.
- Provide a beautiful, professional and easy-to-use interface.

## 3. User roles and access

Single-owner application, not a multi-user property management platform.

| Role | Permissions |
| --- | --- |
| Owner/Admin | Full application access |
| Pending device | Login approval waiting screen only |
| Approved device | Full owner access after authentication |
| Rejected device | No access |
| Tenant | No application access |

No tenant registration, employee accounts or public access to rent information.

### 3.1 Owner registration

- Owner can register the primary account.
- Only one owner account can exist.
- Public registration closes after initial setup.
- Initial setup requires owner verification.
- Owner can update account information.
- Owner can recover account access through a protected recovery process.

### 3.2 Device approval panel

A separate device management panel controls which devices can access the application.

Login workflow: new device login → owner authentication → pending device approval → owner reviews request → approved (dashboard access) or rejected (access denied).

Device management features:

- View pending login requests.
- Approve or reject requests.
- View approved devices.
- View device name and browser.
- View request date and time.
- View last active time.
- Revoke device access.
- Log out other devices.
- Receive new login request notifications.
- Maintain login activity history.
- Automatically expire unanswered requests.

**Important:** A new device must never access rental information before approval. The initial owner device is established during verified setup. Subsequent approvals require an already approved device or the protected account recovery process.

## 4. Dashboard

The dashboard is the main screen.

### 4.1 Dashboard statistics

- Current month expected rent.
- Collected rent.
- Outstanding rent.
- Collection rate.
- Previous month outstanding balance.
- Total active tenants.
- Occupied and vacant units.
- Overdue payments.
- Upcoming rent due dates.
- Upcoming rent increases.
- Monthly collection percentage.
- Yearly rental income.
- Recent payment activity.
- Quick payment recording button.

### 4.2 Quick actions

- Add payment.
- Add tenant.
- Add rental unit.
- Adjust monthly rent.
- Generate report.
- View unpaid tenants.
- View login requests.

## 5. Property and rental unit management

One house with multiple rental units.

### 5.1 Default rental units

- Ground floor.
- First floor.

The owner can rename, add or archive units.

### 5.2 Rental unit information

| Field | Description |
| --- | --- |
| Unit name | Ground floor / First floor |
| Unit number | Unique identifier |
| Monthly rent | Current agreed rent |
| Occupancy status | Occupied or vacant |
| Current tenant | Assigned tenant |
| Rent due date | Monthly payment day |
| Security deposit | Refundable deposit amount |
| Lease start date | Rental agreement start |
| Lease end date | Optional |
| Rent increase policy | Enabled or disabled |
| Notes | Additional information |

### 5.3 Unit management features

- Add rental unit.
- Edit unit information.
- Assign tenant.
- Remove tenant from unit.
- Mark unit as vacant.
- View unit payment history.
- View unit income.
- Archive unused units.
- Maintain previous tenant history.

A unit must not have two active tenant assignments at the same time (unless explicitly designed as a shared unit in a future version).

## 6. Tenant management

### 6.1 Tenant information

| Field | Required |
| --- | --- |
| Tenant full name | Yes |
| Phone number | Yes |
| Rental unit | Yes |
| Monthly rent | Yes |
| Move-in date | Yes |
| Rent due date | Yes |
| Security deposit | Optional |
| CNIC number | Optional |
| Emergency contact | Optional |
| Lease expiry date | Optional |
| Additional notes | Optional |
| Tenant status | Yes |

Sensitive information such as CNIC should only be collected if necessary.

### 6.2 Tenant profile

- Personal information.
- Assigned rental unit.
- Current monthly rent.
- Rent due date.
- Total rent paid.
- Total outstanding balance.
- Payment history.
- Rent increase history.
- Security deposit record.
- Lease information.
- Owner's private notes.

### 6.3 Tenant lifecycle

1. Add tenant.
2. Assign rental unit.
3. Activate tenancy.
4. Record monthly payments.
5. Renew lease or move out.
6. Archive tenant history.

Old tenant records must remain available for historical reporting after move-out.

## 7. Monthly rent management

Core feature.

### 7.1 Monthly rent generation

The application automatically creates a monthly rent obligation for each active tenancy.

| Tenant | Unit | Monthly rent |
| --- | --- | --- |
| Tenant A | Ground floor | Rs. 40,000 |
| Tenant B | First floor | Rs. 40,000 |
| Total | | Rs. 80,000 |

The owner can manually adjust monthly rent where necessary.

### 7.2 Manual rent recording

- Tenant.
- Rental unit.
- Rental month.
- Payment amount.
- Payment date.
- Payment method.
- Transaction reference (optional).
- Additional notes.

Payment methods: Cash, Bank transfer, Easypaisa, JazzCash, Cheque, Other. No online payment gateway required.

### 7.3 Payment statuses

| Status | Meaning |
| --- | --- |
| Paid | Full rent received |
| Partial | Part of rent received |
| Overdue | Due date passed |
| Pending | Not yet paid |
| Advance | Future rent payment |

### 7.4 Monthly rent register

Monthly register showing each tenant's rent and status, plus totals: expected, received, outstanding.

### 7.5 Partial payments

Multiple payments against the same monthly rent. Example:

| Description | Amount |
| --- | --- |
| Monthly rent | Rs. 40,000 |
| First payment | Rs. 15,000 |
| Second payment | Rs. 10,000 |
| Total received | Rs. 25,000 |
| Remaining balance | Rs. 15,000 |

Status updates automatically.

### 7.6 Advance payments

- Accept rent for future months.
- Allocate advance payments to selected months.
- Display unused credit.
- Prevent duplicate allocation.
- Allow the owner to correct allocations with a recorded history.

### 7.7 Payment corrections

- Correct an incorrectly entered payment.
- Reverse a payment with a reason.
- Record a refund.
- Add an adjustment.
- View the original and corrected values.

Financial records must not silently disappear when edited.

## 8. Automatic rent increase system

### 8.1 Rent increase settings

| Setting | Options |
| --- | --- |
| Automatic increase | ON / OFF |
| Increase type | Fixed amount / Percentage |
| Frequency | Monthly / Quarterly / 6 months / Yearly / Custom |
| Increase amount | Owner-defined |
| Effective date | Owner-selected |
| Applicable units | Selected units or all |
| Approval mode | Automatic / Owner confirmation |
| Reminder | Enabled / Disabled |

### 8.2 Example

Current monthly rent Rs. 40,000 with a 10% compounded annual increase: Year 1 Rs. 40,000 → Year 2 Rs. 44,000 → Year 3 Rs. 48,400 → Year 4 Rs. 53,240.

### 8.3 Rent increase rules

- Each tenancy can have its own increase policy.
- Owner can enable or disable increases.
- Preview the new rent before applying.
- Notify the owner before an increase takes effect.
- Preserve previous rent amounts.
- Never retroactively change historical rent records.
- Prevent the same increase from being applied twice.
- Allow manual overrides.
- Disabling the policy stops future increases.

The owner remains responsible for ensuring increases comply with the rental agreement and applicable law.

## 9. Notification and reminder system

### 9.1 Notification types

- Monthly rent entry reminder.
- Upcoming rent due date.
- Rent overdue notification.
- Partial payment reminder.
- Rent increase approaching.
- Lease expiry reminder.
- New device login request.
- Device approval status.
- Monthly report ready.
- Backup failure notification.

### 9.2 Reminder settings

| Setting | Default |
| --- | --- |
| Rent reminder | Enabled |
| Before due date | 3 days |
| On due date | Enabled |
| Overdue reminder | Enabled |
| Overdue frequency | Every 3 days |
| Rent increase reminder | 7 days before |
| Lease expiry reminder | 30 days before |
| Monthly summary | Enabled |

Nonessential reminders can be customized or disabled.

### 9.3 Notification channels

- In-app notifications.
- Browser push notifications, with permission.
- Email notifications, optional.

Notifications respect Pakistan Standard Time (Asia/Karachi).

### 9.4 Notification center

- Unread notification counter.
- Mark as read.
- Mark all as read.
- Notification history.
- Filter by notification type.
- Open related tenant or payment record.

## 10. Reports and document downloads

### 10.1 Report types

- Monthly rent report.
- Yearly rent report.
- Individual tenant report.
- Individual rental unit report.
- Outstanding rent report.
- Payment history report.
- Rent increase history.
- Security deposit report.
- Custom date-range report.
- Annual income summary.

### 10.2 Export formats

PDF (essential), CSV (essential), Excel .xlsx (essential), printable report (essential).

### 10.3 Monthly PDF report

Monthly report with reporting period and per-tenant expected/received/balance rows plus totals. Currency PKR.

### 10.4 Report features

- Select month and year.
- Select custom date range.
- Filter by tenant or unit.
- Include payment details.
- Include outstanding balances.
- Include owner-defined property name.
- Include report generation date.
- Professional print layout.
- Download and print.

Historical reports must reflect original financial records, including documented corrections.

## 11. Payment receipts

Receipt features:

- Unique receipt number.
- Tenant name.
- Rental unit.
- Payment amount.
- Payment date.
- Rent month.
- Remaining balance.
- Payment method.
- Download PDF.
- Print receipt.

## 12. Security deposit management

- Record deposit received.
- Record deposit date.
- Track refundable balance.
- Record deductions with reasons.
- Record deposit refunds.
- Maintain deposit history.
- Generate deposit statement.

Security deposits must not be counted as rental income.

## 13. Lease management

- Lease start date.
- Lease end date.
- Lease duration.
- Monthly rent.
- Renewal date.
- Lease status.
- Expiry reminders.
- Renewal history.
- Move-out date.
- Optional agreement document attachment.

Lease statuses: Active, Expiring soon, Expired, Renewed, Ended.

## 14. Expense tracking

Categories: Maintenance, Repairs, Plumbing, Electricity, Water, Property taxes, Renovation, Other.

Record: amount, date, category, rental unit, description, optional receipt.

Net income = Rental income − Property expenses.

## 15. Search and filtering

Search by: tenant name, phone number, rental unit, receipt number, payment reference.

Filters: month, year, tenant, unit, payment status, payment method, occupancy status, date range.

## 16. Settings panel

### 16.1 General
Application name, property name, owner name, property address, currency, time zone, date format, language.

### 16.2 Rent
Default rent due date, grace period, automatic monthly rent generation, default rent increase policy, late payment tracking, advance payment preferences.

### 16.3 Notification
Rent reminders, overdue reminders, lease reminders, rent increase reminders, login request alerts, email notifications, browser notifications.

### 16.4 Appearance
Light mode, dark mode, system theme, compact dashboard, comfortable dashboard.

### 16.5 Account
Owner profile, change password, account recovery, session management, device management.

### 16.6 Backup and data
Download complete data export, view backup status, automatic backup schedule, backup history, protected data restoration, data retention preferences.

## 17. Backup and data recovery

- Automated database backups.
- Daily backup schedule where supported by the hosting plan.
- Manual data export.
- Backup status monitoring.
- Backup failure alerts.
- Periodic restoration verification.
- Recovery documentation.
- Historical financial record preservation.

PDF reports are not a replacement for a restorable database backup.

## 18. UI/UX design specification

### 18.1 Design direction

Premium financial management application. Clean, modern, professional typography, rounded cards, soft shadows, elegant sidebar, clear financial statistics, smooth transitions, accessible contrast, minimal clutter, mobile-first responsive layout, consistent icons.

### 18.2 Color palette

| Role | Color |
| --- | --- |
| Primary | #047857 |
| Secondary | #0F172A |
| Background | #F8FAFC |
| Success | #16A34A |
| Warning | #D97706 |
| Danger | #DC2626 |

### 18.3 Typography

- Primary font: Inter.
- Alternative: Plus Jakarta Sans.
- Clear headings.
- Readable financial figures.
- Consistent spacing.
- Large touch targets.

### 18.4 Desktop navigation

Dashboard · Rental units · Tenants · Monthly rent · Payments · Rent increases · Expenses · Reports · Notifications · Device requests · Settings.

### 18.5 Mobile interface

- Responsive mobile dashboard.
- Bottom navigation.
- Quick payment entry.
- Mobile-friendly tenant cards.
- Collapsible navigation.
- Easy report downloading.
- Large action buttons.

## 19. Technical architecture

### 19.1 Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React |
| Build tool | Vite |
| Language | TypeScript |
| Backend | Node.js + Express |
| Database | MongoDB Atlas |
| ODM | Mongoose |
| Validation | Zod |
| Routing | React Router |
| Server state | TanStack Query |
| Forms | React Hook Form |
| HTTP client | Axios |
| Charts | Recharts |
| UI styling | Tailwind CSS |
| Icons | Lucide |
| Authentication | Owner authentication and approved devices |
| Scheduled jobs | Background scheduler |
| PDF reports | Server-side PDF generation |
| Excel reports | Excel export library |
| Frontend hosting | Vercel |
| Backend hosting | Render or Railway |
| Monitoring | Structured logs and error monitoring |
| API testing | Postman |

Dependency versions are intentionally not pinned in this PRD. Current stable releases are verified before creating package manifests (see blueprint Version Safety Rule).

### 19.2 System architecture

Approved device (desktop / mobile / tablet) → React + TypeScript frontend (dashboard, forms, reports, settings) → Express backend API (business rules, authentication, rent processing) → MongoDB Atlas (persistent financial and application records).

### 19.3 Architecture principles

- Modular monorepo.
- Separation of frontend and backend.
- REST API.
- Strict TypeScript.
- Reusable components.
- Centralized validation.
- Centralized error handling.
- Domain-specific business services.
- Documented API endpoints.
- Automated testing.
- Cloud-ready deployment.

## 20. Database design

### 20.1 Collections

| Collection | Purpose |
| --- | --- |
| owners | Single owner account |
| devices | Approved devices |
| loginRequests | Pending device requests |
| sessions | Owner sessions |
| properties | House information |
| rentalUnits | Ground and first-floor units |
| tenants | Tenant profiles |
| tenancies | Tenant-to-unit rental agreements |
| rentInvoices | Monthly rent obligations |
| payments | Recorded payments |
| paymentAllocations | Payment distribution across months |
| rentIncreasePolicies | Scheduled rent increases |
| rentHistory | Historical rent amounts |
| deposits | Security deposit records |
| expenses | Property expenses |
| notifications | Owner reminders |
| auditLogs | Record change history |
| settings | Application preferences |

### 20.2 Entity relationships

Owner → Property → Rental units (ground floor, first floor) → Tenancies (tenant + unit + agreement) → Monthly rent invoices (expected rent and outstanding) → Payment records (receipts and allocations).

### 20.3 Financial data rules

- Store monetary amounts in integer paisa, not floating-point.
- Each tenancy can have only one rent invoice per billing month.
- Payments must have unique identifiers.
- Preserve historical rent amounts.
- Record payment corrections separately.
- Prevent duplicate payment allocation.
- Store timestamps consistently and display in Asia/Karachi.
- Use explicit billing months rather than relying on timestamps alone.
- Maintain transaction history.

## 21. Business rules

### 21.1 Rent calculation

Outstanding rent = Rent due − Allocated payments.

### 21.2 Collection rate

Collection rate = (Rent collected ÷ Expected rent) × 100. Use payments allocated to the selected billing period. If no rent is expected, show the collection rate as not applicable.

### 21.3 Rent increase calculation

New rent = Current rent × (1 + Increase rate).

### 21.4 Important rules

- Only the owner can manage rental data.
- Unapproved devices cannot access private records.
- Rent increases must not change previous months.
- Vacant units must not generate new rent obligations.
- Ended tenancies must retain historical records.
- Partial payments must reduce outstanding balances.
- Overdue status depends on the due date and unpaid balance.
- Security deposits remain separate from rental income.
- Advance payments must not be counted twice.
- Scheduled jobs must not generate duplicate invoices or increases.
- Manual adjustments must include a reason.

## 22. Privacy and access requirements

- Single-owner access.
- Mandatory authentication.
- New-device approval.
- Protected account recovery.
- Owner-controlled device revocation.
- Login activity history.
- Private financial reports.
- No public tenant directory.
- No public financial records.
- Session expiry.
- Owner-controlled data export.
- Minimal collection of sensitive tenant information.
- No sensitive information in public logs.
- Independent security review before production deployment.

Device approval is an additional access control, not a replacement for owner authentication.

## 23. API architecture

Versioned REST API per the blueprint.

| Module | Base endpoint |
| --- | --- |
| Authentication | /api/v1/auth |
| Device requests | /api/v1/device-requests |
| Devices | /api/v1/devices |
| Owner profile | /api/v1/owner |
| Property | /api/v1/property |
| Rental units | /api/v1/units |
| Tenants | /api/v1/tenants |
| Tenancies | /api/v1/tenancies |
| Monthly rent | /api/v1/rent-invoices |
| Payments | /api/v1/payments |
| Rent increases | /api/v1/rent-increases |
| Deposits | /api/v1/deposits |
| Expenses | /api/v1/expenses |
| Notifications | /api/v1/notifications |
| Reports | /api/v1/reports |
| Dashboard | /api/v1/dashboard |
| Settings | /api/v1/settings |
| Activity history | /api/v1/activity |

Standard success response:

```json
{ "success": true, "data": {} }
```

Standard error response:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Please check the submitted information."
  }
}
```

Every endpoint must document request fields, response formats, access requirements and business rules.

## 24. Repository structure

Planned monorepo:

```text
roma-rent-tracker/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── middleware/
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── devices/
│   │   │   ├── property/
│   │   │   ├── units/
│   │   │   ├── tenants/
│   │   │   ├── tenancies/
│   │   │   ├── rent/
│   │   │   ├── payments/
│   │   │   ├── increases/
│   │   │   ├── deposits/
│   │   │   ├── expenses/
│   │   │   ├── notifications/
│   │   │   ├── reports/
│   │   │   └── settings/
│   │   ├── services/
│   │   ├── jobs/
│   │   ├── utils/
│   │   ├── types/
│   │   ├── app.ts
│   │   └── server.ts
│   ├── tests/
│   ├── postman/
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   ├── auth/
│   │   ├── components/
│   │   ├── layouts/
│   │   ├── features/
│   │   ├── pages/
│   │   ├── hooks/
│   │   ├── lib/
│   │   ├── types/
│   │   └── styles/
│   └── .env.example
├── docs/
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── API.md
│   └── ROADMAP.md
├── .github/workflows/
├── .gitignore
├── README.md
└── package.json
```

Each backend resource module follows the blueprint's routes, controller, service, model and validation schema structure.

## 25. Development roadmap

### Phase 1 — Project foundation
Monorepo, TypeScript, frontend/backend setup, database connection, environment validation, shared error response structure, initial UI design system, health/readiness endpoints, README and documentation.
**Deliverable:** Working application foundation.

### Phase 2 — Authentication and device approval
Single-owner registration, owner login, device request workflow, approval/rejection panel, approved device management, account recovery, session management.
**Deliverable:** Private owner-only application access.

### Phase 3 — Property and tenant management
Property setup, ground/first-floor units, tenant management, tenancy assignment, tenant profiles, occupancy tracking, historical tenant records.
**Deliverable:** Complete rental unit and tenant management.

### Phase 4 — Rent and payment management
Monthly rent generation, manual rent entry, full/partial/advance payments, outstanding balances, payment corrections, payment history.
**Deliverable:** Fully functional rent tracking.

### Phase 5 — Dashboard and analytics
Financial summary cards, monthly collection charts, yearly income charts, tenant payment status, occupancy overview, recent activity, responsive dashboard.
**Deliverable:** Professional owner dashboard.

### Phase 6 — Automation
Rent reminders, overdue notifications, automatic rent increases, lease expiry reminders, monthly summaries, notification center.
**Deliverable:** Automated rent management.

### Phase 7 — Reports and additional features
Monthly/yearly PDF reports, Excel and CSV exports, payment receipts, deposit management, expense tracking, profitability reports.
**Deliverable:** Complete financial recordkeeping.

### Phase 8 — Testing and deployment
Automated tests, Postman collection, financial calculation tests, device approval acceptance tests, mobile responsiveness testing, backup and recovery verification, production deployment, final documentation.
**Deliverable:** Production-ready application after acceptance testing.

## 26. Feature priority

**P0 — Essential:** Owner authentication; device approval panel; rental units and tenants; monthly rent tracking; manual payment recording; outstanding balances; dashboard; monthly and yearly reports; data backups.

**P1 — Advanced:** Automatic rent increases; rent reminders; partial and advance payments; payment receipts; lease tracking; security deposits; expense tracking; dark mode.

**P2 — Future enhancements:** Agreement document storage; Urdu language support; installable PWA; optional email summaries; advanced income forecasting; offline report viewing.

## 27. Testing requirements

| Test scenario | Expected result |
| --- | --- |
| Second owner registration | Rejected |
| New unapproved device | Access blocked |
| Approved device | Owner can access after authentication |
| Revoked device | Access removed |
| Add tenant | Tenant saved |
| Assign occupied unit | Conflict identified |
| Record full payment | Status becomes paid |
| Record partial payment | Remaining balance calculated |
| Miss due date | Status becomes overdue |
| Duplicate monthly invoice | Prevented |
| Automatic rent increase | Applied once |
| Disable rent increase | Future increases stopped |
| Generate monthly PDF | Correct records exported |
| Generate yearly report | Correct yearly totals |
| Archive tenant | History preserved |
| Restore backup | Records recovered correctly |
| Mobile dashboard | Responsive and usable |

## 28. AI development workflow

Rules for DeepSeek (OpenCode):

- Implement one phase at a time.
- Do not generate the entire application in one prompt.
- Follow the finalized PRD.
- Maintain consistent folder structure.
- Do not invent dependencies or package versions.
- Verify dependency releases before installation.
- Keep real environment secrets outside AI context.
- Update documentation after each phase.
- Run tests before declaring a task complete.
- Do not modify unrelated modules.
- Do not proceed to the next phase without approval.

## 29. First DeepSeek implementation task

### Task 001 — ROMA Project Foundation

Implement ONLY Phase 1: Project Foundation. Do not implement the complete business application yet.

**Technology stack:** React, Vite, TypeScript, Node.js, Express, MongoDB Atlas, Mongoose, Zod, Tailwind CSS.

**Dependency verification:** Verify current stable dependency releases; check compatibility and security advisories; use a supported Node.js LTS release; do not copy version numbers from memory or old documentation; report what was verified.

**Repository structure:** monorepo containing backend/, frontend/, docs/, README.md, .gitignore.

**Backend requirements:** Express application; TypeScript strict mode; environment configuration validation; MongoDB connection module; centralized error handling; standard API response format; GET /health; GET /ready; modular resource folder structure.

**Frontend requirements:** React and TypeScript application; responsive application layout; modern sidebar; dashboard placeholder; header with application title; light and dark theme foundation; reusable UI components; loading and error states; premium emerald-green and white design.

**Documentation:** docs/PRD.md, docs/ARCHITECTURE.md, docs/ROADMAP.md, README.md, backend and frontend .env.example files.

**Testing:** TypeScript type checking; linting; basic backend tests; verify frontend build; verify backend startup with valid configuration.

**Restrictions:** no future business modules yet; no real credentials; no environment secrets committed; no invented package versions; do not claim tests passed unless actually executed; do not proceed to Phase 2.

**Completion report:** files created; architecture summary; dependencies and verification results; commands to run; tests executed and results; remaining issues; recommended next task.

Stop after Phase 1 and wait for approval.

## 30. Final acceptance criteria

ROMA is complete when the owner can:

- Register one owner account.
- Approve or reject new devices.
- Manage ground-floor and first-floor rental units.
- Add, edit and archive tenants.
- View who has paid rent this month.
- Identify unpaid and overdue tenants.
- Record full, partial and advance payments.
- Manually adjust rent.
- Enable or disable automatic rent increases.
- Receive rent reminders.
- Download monthly and yearly PDF reports.
- Export Excel and CSV records.
- Generate payment receipts.
- Track deposits and expenses.
- View historical rental income.
- Access the application from approved devices.
- Recover financial records from backups.

## 31. Final project summary

| Detail | Value |
| --- | --- |
| Architecture | MERN + TypeScript |
| Access | Single owner |
| Property | Double-storey house |
| Deployment | Cloud |
| Development phases | 8 phases |
| PRD version | 1.0 |
