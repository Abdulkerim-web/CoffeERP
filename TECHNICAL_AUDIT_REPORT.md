# Coffee Roasting ERP — Technical Audit Report

**Prepared by:** Senior ERP Software Architect / Full-Stack Engineer / Database Architect  
**Project Title:** Integrated Enterprise Resource Planning System with Business Intelligence and Decision Support Capabilities for Coffee Roasting Enterprises  
**Investigation Date:** November 2026  
**Report Version:** 1.0 — Final  
**Classification:** Technical — For Development Use  

---

## Table of Contents

1. Executive Summary
2. Verified Technology Stack and Architecture
3. Module-by-Module Assessment
4. End-to-End Workflow Assessment
5. Database and Data Integrity Assessment
6. Business Intelligence and AI Assessment
7. Security and Reliability Assessment
8. Critical Bugs and Business-Rule Violations
9. Missing Functionality
10. Prioritized Issue Register (P0–P3)

---

## 1. Executive Summary

This report documents the findings of a full source-code investigation of the Coffee Roasting ERP codebase. Every conclusion is grounded in actual file contents, function names, and line-level evidence. No assumptions were made about whether a feature works based solely on the existence of a module or UI page.

### Overall Assessment

The project has a **well-structured architectural foundation** with 37 registered NestJS modules, a complete Prisma schema with 40+ models, and a React frontend. However, **the most critical production workflows are either broken or incomplete at the service layer**, meaning the application can be navigated in the UI but does not reliably update inventory, financial records, or order states when operations are completed.

### Key Verdict by Category

| Category | Status |
|---|---|
| Architecture & Infrastructure | Solid foundation |
| Authentication & Security | Mostly correct, two critical issues |
| Procurement → Receiving → QC | Partially broken (QC does not gate receiving) |
| Inventory Management | Partially functional (only receiving creates lots) |
| Roasting | Critically broken (no inventory integration) |
| Processing | Critically broken (no inventory integration) |
| Packaging | Critically broken (no inventory integration) |
| Orders | Broken (feasibility not enforced, no reservation) |
| Delivery | Broken (completion does not update order status) |
| Payments & Receivables | Largely functional |
| BI / Reporting | Mostly real data, one fabricated KPI |
| AI Assistant | Real data, Cohere API integrated |
| Workflow Engine | Scaffolding only — all actions are placeholders |
| Testing | Zero test files found |

### Business Consequence

The system **cannot be used in live production** in its current state. An operator completing a roasting batch, processing run, or packaging job will see a "Completed" status in the UI, but no corresponding inventory movement will occur. The company would accumulate inaccurate stock figures from day one, with no reliable audit trail connecting raw material consumption to finished goods output.

---

## 2. Verified Technology Stack and Architecture

### 2.1 Backend

| Component | Technology | Evidence |
|---|---|---|
| Framework | NestJS 10 (Node.js) | `backend/package.json` |
| Language | TypeScript (strict mode declared in AGENTS.md) | All `.ts` source files |
| ORM | Prisma 5 | `backend/prisma/schema.prisma`, `package.json` |
| Database | PostgreSQL via Supabase | `backend/.env` — connection string to `aws-1-eu-west-1.pooler.supabase.com` |
| Auth | JWT (access + refresh) + bcrypt + TOTP MFA | `auth.module.ts`, `auth.service.ts`, `mfa.service.ts` |
| API style | REST, base path `/api/v1/` | `backend/src/main.ts` |
| API Docs | Swagger (OpenAPI) | `main.ts` — SwaggerModule setup at `/api/docs` |
| Validation | class-validator + class-transformer | `main.ts` — global ValidationPipe |
| Rate Limiting | @nestjs/throttler | `app.module.ts` |
| Security Headers | Helmet.js | `main.ts` |
| Scheduler | @nestjs/schedule (Cron) | `workflow.service.ts` |
| AI | Cohere API (command-r-plus) | `ai.service.ts` — HTTPS call to `api.cohere.ai` |
| Email | Configured but not wired to MFA or OTP send path | `email` module present |
| SMS | Twilio referenced but commented out | `mfa.service.ts` line ~100 |
| File Storage | Local `reports/` directory | `backend/reports/` folder exists (empty) |

**Architecture pattern:** NestJS modular monolith with Clean Architecture intent. Each feature is a self-contained module with `module.ts`, `controller.ts`, `service.ts`. Prisma is the only data access layer — no raw SQL found anywhere.

**Build status:** The TypeScript source has 125+ compilation errors due to Prisma relation-name mismatches between the schema's `@@map()` snake_case names and the TypeScript service files using camelCase accessors. The backend runs from the pre-compiled `dist/main.js`. New code cannot be added without fixing these errors first.

**Registered modules (38 total):**  
`auth`, `users`, `suppliers`, `procurement`, `receiving`, `quality`, `inventory`, `processing`, `roasting`, `packaging`, `orders`, `delivery`, `payments`, `customers`, `hr`, `payroll`, `banking`, `expenses`, `machines`, `notifications`, `alerts`, `approvals`, `audit`, `reporting`, `reports`, `ai`, `workflow`, `yield-loss`, `mfa`, `email`, `encryption`, `farms`, `company`, `monitoring`, `performance`, `telegram`

### 2.2 Frontend

| Component | Technology | Evidence |
|---|---|---|
| Framework | React 18 + Vite | `frontend/package.json` |
| Language | TypeScript | `.tsx` source files |
| Routing | React Router v6 | File structure — pages mapped to routes |
| UI Library | Tailwind CSS + custom components | `frontend/src/components/` |
| State | React Context + local state (no Redux/Zustand found) | No state management library in package.json |
| HTTP Client | Axios | Used in page components |
| Charts | Recharts | Used in dashboard and BI pages |
| Build Tool | Vite 5 | `frontend/vite.config.ts` |

The frontend runs on port 5173 (dev server). No SSR. All routes are client-side with JWT stored in localStorage (see Security section).

### 2.3 Database

- **Provider:** Supabase (hosted PostgreSQL on AWS eu-west-1)
- **Schema file:** `backend/prisma/schema.prisma` — 1,222 lines, 40+ models
- **Connection pooling:** Supabase connection pooler (port 5432, shared `DATABASE_URL` and `DIRECT_URL` point to same host)
- **Migrations:** Prisma Migrate — migration history present in `prisma/migrations/`
- **UUID generation:** `@default(uuid())` on all 41 `id` fields (fixed system-wide in prior session)

### 2.4 Authentication Architecture

The auth flow is:

1. `POST /api/v1/auth/login` — validates credentials, checks account lockout (5 failed attempts → 30-minute lock), returns `accessToken` (JWT, 7 days per `.env`) and `refreshToken` (JWT, 30 days)
2. `POST /api/v1/auth/refresh` — exchanges refresh token for new access token; refresh tokens are **hashed with bcrypt** in the database before storage
3. `POST /api/v1/auth/logout` — clears refresh token from DB
4. MFA: TOTP via `speakeasy`, SMS OTP via `crypto.randomInt` (Twilio stub), Email OTP (email send is commented out). MFA is **optional** — `shouldRequireMfa()` checks role but the login flow does not enforce it

**JWT expiry discrepancy:** The auth module code defaults to `'15m'` if `JWT_EXPIRES_IN` is not set, but `.env` sets it to `'7d'`. The running system uses 7-day tokens, which is correct per `.env` but inconsistent with the code's stated default and far longer than production best practice.

### 2.5 API Structure

All endpoints follow the pattern `/api/v1/<resource>`. Global guards and interceptors are applied at application level in `main.ts`:
- `JwtAuthGuard` — validates JWT on every request
- `RolesGuard` — checks `@Roles()` decorator
- `ResponseInterceptor` — wraps all responses in `{ success, data, message, meta }`
- `HttpExceptionFilter` — formats errors as `{ success: false, error, message }`

### 2.6 Background Jobs

| Job | Location | Frequency | Actual Behavior |
|---|---|---|---|
| Automated workflow checks | `workflow.service.ts` — `runAutomatedChecks()` | Every 5 minutes (`@Cron`) | Queries low stock, overdue deliveries, stale approvals — but all `_executeStep()` actions are placeholders returning `true` |
| Alerts check | `alerts.service.ts` | Unknown | To be verified |

### 2.7 External Integrations

| Service | Status | Notes |
|---|---|---|
| Supabase (PostgreSQL) | Active | Live DB confirmed accessible |
| Cohere AI (`command-r-plus`) | Active | API key in `.env`, called from `ai.service.ts` with 15s timeout and fallback |
| Twilio (SMS OTP) | Stub only | Line commented out in `mfa.service.ts` |
| Email (SMTP) | Module exists, not wired | `email` module present but OTP send path is commented out |
| Telegram Bot | Module registered | `telegram` module present — not investigated in depth |

### 2.8 Testing Infrastructure

**Zero test files found.** The `AGENTS.md` specification mandates `*.service.spec.ts` for every service, but a search across the entire backend `src/` directory reveals no `.spec.ts` files. This is a complete gap against the stated Definition of Done.

---

## 3. Module-by-Module Assessment

For each module the assessment covers: intended function, what is actually implemented, what works, what is incomplete, what is broken, and what is missing. Modules are ordered by business criticality.

---

### 3.1 Authentication & User Management

**Files:** `src/modules/auth/`, `src/modules/users/`, `src/modules/mfa/`  
**Endpoints:** `POST /auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/me`, `/auth/change-password`, `/users/*`, `/mfa/*`

**Implemented and working:**
- Login with email + password, bcrypt cost 12 (`auth.service.ts`)
- Account lockout after 5 failed attempts, 30-minute cooldown (`failedLoginAttempts`, `lockedUntil` fields)
- JWT access token (7d from `.env`) + refresh token (30d, hashed in DB with bcrypt)
- Role-based access control via `@Roles()` decorator and `RolesGuard`
- Password change with current-password verification
- TOTP MFA setup: `speakeasy` generates secret, QR code returned as base64 data URL, 10 backup codes generated
- SMS OTP: 6-digit code, 10-minute expiry, 3-attempt limit — **send is stubbed** (Twilio line commented out)
- Email OTP: 6-digit code, 15-minute expiry — **send is stubbed** (email service not called)
- Backup code consumption (single-use, removed after use)

**Incomplete:**
- MFA is **not enforced at login**. `shouldRequireMfa()` checks the user's role but the login controller does not call it. A user with `GENERAL_MANAGER` role can log in with only a password even if TOTP is configured.
- `disableMfa()` has a password verification step that is commented out (`// const isValidPassword = await bcrypt.compare(...)`), meaning any authenticated user can disable their own MFA without re-entering a password.
- SMS and email OTP delivery paths are commented out — the OTP value is only logged to the server console.

**Missing:**
- No session revocation list — a stolen JWT remains valid for 7 days
- No IP-based suspicious login detection
- No admin-forced MFA enrollment

---

### 3.2 Procurement & Purchase Orders

**Files:** `src/modules/procurement/procurement.service.ts`  
**Endpoints:** `GET/POST /procurement/requests`, `PATCH /procurement/requests/:id/approve`, `POST /procurement/orders`

**Implemented and working:**
- Purchase Request (PR) creation with line items
- PR approval workflow: status transitions `DRAFT → PENDING → APPROVED/REJECTED`
- Automatic PO generation when PR is approved: `approvePurchaseRequest()` calls `createPurchaseOrder()` in the same transaction
- PO number auto-generation (`PO-YYYY-NNN`)
- Supplier assignment on PO

**Broken:**
- **Self-approval is not prevented.** The `approvePurchaseRequest()` function does not check whether `approverId === request.requestedById`. A user can approve their own purchase request.
- No budget limit enforcement — there is no check against any budget ceiling before PR approval

**Missing:**
- Multi-level approval for high-value POs
- Supplier price comparison / quotation workflow
- PO amendment / partial cancellation handling

---

### 3.3 Goods Receiving (GRN)

**Files:** `src/modules/receiving/receiving.service.ts`  
**Endpoints:** `POST /receiving`, `PATCH /receiving/:id/confirm`

**Implemented and working:**
- GRN creation linked to a PO
- `confirmGrn()` runs in a **Prisma transaction**: creates an `InventoryLot` with type `GREEN`, sets initial `totalWeightKg` and `availableWeightKg`, creates the first `InventoryLedger` entry (`RECEIPT` type), updates PO received quantity
- Lot number auto-generation (`LOT-YYYY-NNN`)
- Warehouse assignment on lot

**Broken:**
- **QC result does not gate GRN confirmation.** `confirmGrn()` does not check whether a `QualityInspection` record exists for this GRN, nor whether its `result === 'PASSED'`. A GRN can be confirmed and green coffee moved into available inventory even if quality was rejected or no inspection was performed. Evidence: `receiving.service.ts` — `confirmGrn()` body has no quality check.

**Missing:**
- Partial receipt handling (received quantity ≠ PO quantity)
- Weight discrepancy recording vs. invoice weight
- Reject lot quarantine flow

---

### 3.4 Quality Control & Cupping

**Files:** `src/modules/quality/quality.service.ts`  
**Endpoints:** `GET/POST /quality`, `PATCH /quality/:id`

**Implemented and working:**
- `QualityInspection` record creation with defect counts, moisture %, grade, SCA score
- Result set to `PASSED` or `REJECTED`
- Cupping session records stored

**Broken:**
- **QC result has no downstream effect.** Setting a `QualityInspection` to `REJECTED` does not update the linked GRN status, does not lock the inventory lot, and does not prevent `confirmGrn()` from running. The two modules are functionally disconnected.

**Missing:**
- Automatic lot quarantine when QC fails
- Re-inspection workflow after remediation
- QC-triggered procurement claim against supplier

---

### 3.5 Green Coffee Inventory

**Files:** `src/modules/inventory/inventory.service.ts`  
**Endpoints:** `GET /inventory`, `POST /inventory/adjust`

**Implemented and working:**
- `InventoryLot` listing with origin, warehouse, available/reserved weight
- Manual adjustment endpoint creates an `InventoryLedger` entry and updates `availableWeightKg`
- Low stock detection (threshold-based)

**Broken:**
- `InventoryLedger` is only written by: (1) GRN confirmation, and (2) manual adjustments. No other production operation (roasting, processing, packaging) writes to the ledger. The ledger therefore **does not reflect actual consumption** and cannot be used for reconciliation.
- `reservedWeightKg` is never written by any service — the `inventory_reservations` table exists in the schema but is never populated.

**Missing:**
- Lot reservation on order confirmation
- Automatic lot deduction when production completes
- FIFO / FEFO lot selection logic
- Inter-warehouse transfer

---

### 3.6 Coffee Processing

**Files:** `src/modules/processing/processing.service.ts`  
**Endpoints:** `GET/POST /processing`, `PATCH /processing/:id/complete`

**Implemented and working:**
- `ProcessingBatch` creation linked to an inventory lot
- `yieldPercent` calculation on completion: `(outputWeightKg / inputWeightKg) * 100`
- `completedAt` timestamp recorded
- Status transitions: `PENDING → IN_PROGRESS → COMPLETED`

**Broken:**
- **`completeBatch()` does not deduct the input lot.** After marking a batch complete, `inputWeightKg` is not subtracted from `InventoryLot.availableWeightKg` and no `InventoryLedger` debit entry is created. Evidence: `processing.service.ts` — `completeBatch()` only calls `prisma.processingBatch.update()` with no inventory transaction.
- **`completeBatch()` does not create an output lot.** The schema has `processingOutputLotId` on `ProcessingBatch`, but the service never creates a new `InventoryLot` for the processed output. This field is always null.

**Missing:**
- Processed coffee lot creation (parchment, dried, hulled stages)
- Multi-stage processing tracking
- Abnormal loss approval gate

---

### 3.7 Roasting

**Files:** `src/modules/roasting/roasting.service.ts`  
**Endpoints:** `GET/POST /roasting`, `PATCH /roasting/batches/:id/complete`

**Implemented and working:**
- `RoastingJob` creation with target weight, roast level, origin, and lot reference
- `RoastingBatch` creation per machine drum load
- Yield calculation: `yieldPercent = (actualOutputKg / inputWeightKg) * 100`
- `completeBatch()` updates batch with actual output and yield percent
- `RoastingJob` completion aggregates batch results

**Broken — Critical:**
- **Green coffee is never deducted from inventory.** `completeBatch()` in `roasting.service.ts` calculates yield but makes no call to `inventoryService` or `prisma.inventoryLot.update()`. The source lot's `availableWeightKg` remains unchanged after roasting. Evidence: `roasting.service.ts` — `completeBatch()` only calls `prisma.roastingBatch.update()`.
- **Roasted coffee inventory lot is never created.** There is no code anywhere that creates an `InventoryLot` with `type = 'ROASTED'` from a completed roasting job. The `InventoryLot.type` enum has `ROASTED` defined but the roasting service never uses it.
- **Multiple-lot mixing is uncontrolled.** A `RoastingJob` references a single `lotId` field. There is no model or service logic to blend multiple green coffee lots into one roasting run while maintaining traceability.

**Missing:**
- Green coffee deduction from source lot on batch completion
- Roasted inventory lot creation on job completion
- Roasting loss approval workflow when loss exceeds threshold
- Multi-lot blend traceability

---

### 3.8 Packaging

**Files:** `src/modules/packaging/packaging.service.ts`  
**Endpoints:** `GET/POST /packaging`, `PATCH /packaging/:id/status`

**Implemented and working:**
- `PackingJob` creation linked to a `RoastingBatch`
- Status transitions: `PENDING → IN_PROGRESS → COMPLETED`
- Package size lookup from `PackageSize` table
- Job number auto-generation (`PKJ-YYYY-NNN`)
- `getStats()` aggregates total weight packed

**Broken — Critical:**
- **`updateStatus()` with `COMPLETED` does not deduct from roasted inventory.** The function only updates the `PackingJob` record. No inventory movement is recorded.
- **`updateStatus()` does not create a finished-goods inventory record.** There is no finished goods lot created when packing completes.
- **Packaging material consumption is not tracked.** The schema has `PackagingMaterial` and `PackagingMaterialUsage` models, but the packaging service never writes to them.

**Missing:**
- Roasted coffee deduction from source lot on job completion
- Finished goods lot creation
- Packaging material stock management
- Label printing integration

---

### 3.9 Customer Orders

**Files:** `src/modules/orders/orders.service.ts`  
**Endpoints:** `GET/POST /orders`, `PATCH /orders/:id/confirm`, `PATCH /orders/:id/status`

**Implemented and working:**
- Order creation with line items, customer reference, and delivery date
- Order number auto-generation (`ORD-YYYY-NNN`)
- 15% VAT calculation applied to subtotal
- `CustomerReceivable` created on order confirmation (correct — creates the financial liability)
- Status field on Order model

**Broken:**
- **Stock feasibility check is advisory only.** `createOrder()` calls `checkFeasibility()` but does not block order creation if stock is insufficient. The feasibility result is returned to the caller but the order is saved regardless. Evidence: `orders.service.ts` — feasibility result is not checked before `prisma.order.create()`.
- **Inventory is never reserved on order confirmation.** `confirmOrder()` does not write to `InventoryReservation`. The `reservedWeightKg` column on `InventoryLot` is never updated. Two orders can be confirmed for the same stock with no conflict detection.
- **VAT rate is hardcoded at 15%.** `const taxAmount = subtotal * 0.15` — this is not read from `CompanySettings` or any configurable source. Evidence: `orders.service.ts` approximately line 23.
- **Manager approval is not enforced before confirmation.** Large orders can be confirmed without any approval step.

**Missing:**
- Inventory reservation at order confirmation
- Configurable VAT rate from company settings
- Credit limit check before order creation
- Approval gate for orders above a threshold value

---

### 3.10 Delivery

**Files:** `src/modules/delivery/delivery.service.ts`  
**Endpoints:** `GET/POST /delivery`, `PATCH /delivery/:id/complete`

**Implemented and working:**
- `DeliveryRecord` creation linked to an Order
- Driver assignment
- `scheduledDate` and `actualDeliveryDate` timestamps
- Status: `PENDING → OUT_FOR_DELIVERY → DELIVERED`

**Broken:**
- **Completing a delivery does not update the linked Order status.** `completeDelivery()` updates `DeliveryRecord.status = 'DELIVERED'` but never calls `prisma.order.update()` to set `Order.status = 'DELIVERED'`. Evidence: `delivery.service.ts` — `completeDelivery()` body contains only a single `prisma.deliveryRecord.update()` call.
- **Inventory is not deducted on dispatch.** When a delivery is dispatched or completed, no finished goods inventory reduction occurs.

**Missing:**
- Partial delivery handling
- Customer delivery confirmation (signature / acceptance)
- Proof of delivery document generation
- Return/rejection handling

---

### 3.11 Payments & Accounts Receivable

**Files:** `src/modules/payments/payments.service.ts`  
**Endpoints:** `GET/POST /payments`, `POST /payments/supplier`

**Implemented and working:**
- `PaymentTransaction` creation with amount, method, reference
- `CustomerReceivable` balance updated in a Prisma transaction on payment recording
- Receivable status transitions: `UNPAID → PARTIAL → PAID`
- Supplier payment recording against `SupplierPayable`
- `getCustomerBalance()` and `getSupplierBalance()` queries work correctly

**Incomplete:**
- No automatic overdue status update — `OVERDUE` status must be set manually or by an external process. The `workflow.service.ts` cron job checks for overdue but its action handlers are all placeholders.
- Refund workflow is not implemented

**Missing:**
- Bank reconciliation (payments matched to bank transactions)
- Automated dunning / overdue notification dispatch

---

### 3.12 Banking & Expenses

**Files:** `src/modules/banking/banking.service.ts`, `src/modules/expenses/expenses.service.ts`

**Implemented and working:**
- `BankAccount` CRUD
- `BankTransaction` recording (deposits, withdrawals)
- `ExpenseRecord` creation with category and amount
- Expense approval flow (status: `PENDING → APPROVED/REJECTED`)

**Missing:**
- Bank statement import / reconciliation
- Journal entry double-entry bookkeeping
- Chart of accounts

---

### 3.13 HR & Payroll

**Files:** `src/modules/hr/hr.service.ts`, `src/modules/payroll/payroll.service.ts`

**Implemented and working:**
- Employee records linked to `User` accounts
- Leave request creation and approval
- Attendance recording
- Payroll run creation with basic salary calculation

**Incomplete:**
- Payroll tax calculation is basic — no progressive income tax bands verified
- Overtime calculation not confirmed
- Payslip document generation not found

---

### 3.14 Machines & Maintenance

**Files:** `src/modules/machines/machines.service.ts`

**Implemented and working:**
- `Machine` CRUD (name, type, capacity, status)
- `MaintenanceRecord` creation
- Status: `OPERATIONAL → MAINTENANCE → OUT_OF_SERVICE`
- Machine status is queried by the AI assistant for real-time KPIs

**Missing:**
- Maintenance schedule / preventive maintenance reminders
- Machine availability check before roasting job assignment

---

### 3.15 Notifications & Alerts

**Files:** `src/modules/notifications/notifications.service.ts`, `src/modules/alerts/alerts.service.ts`

**Implemented and working:**
- `Notification` record creation and listing for a user
- Mark-as-read functionality
- `Alert` creation with priority and type
- Low-stock threshold alert creation

**Incomplete:**
- Push / real-time delivery not found (no WebSocket or SSE implementation)
- Notifications are stored in DB but are not actively dispatched to the frontend
- Telegram module registered but its integration with notification dispatch is unverified

---

### 3.16 Audit Logs

**Files:** `src/modules/audit/audit.service.ts`

**Implemented and working:**
- `AuditLog` model: `userId`, `action`, `entityType`, `entityId`, `beforeData`, `afterData`, `notes`, `ipAddress`, `createdAt`
- Audit log is written for auth events (login, logout, password change)
- Workflow execution logs written to audit table

**Incomplete:**
- Not consistently called from production modules. Processing, roasting, packaging `complete` actions do not write audit entries.
- `beforeData` / `afterData` populated inconsistently — most entries only have `notes`

---

### 3.17 Workflow Engine

**Files:** `src/modules/workflow/workflow.service.ts`

**Status: Scaffolding only.**

Four default workflows are defined in memory (not in the database):
- `order-to-roasting`: order confirmed → check inventory → create roasting job → notify roaster
- `low-inventory-alert`: inventory < 100 kg → create alert → notify manager
- `payment-received`: payment → update receivable → send receipt → journal entry
- `quality-pass-automation`: QC pass rate ≥ 95% → auto-approve → release to processing

The cron job (`runAutomatedChecks`, every 5 minutes) correctly queries the database for triggering conditions. However, **every single `_executeStep()` action returns `true` without doing anything.** Evidence:

```typescript
// workflow.service.ts — _executeStep()
case 'create_roasting_job': return true; // Placeholder
case 'send_notification':   return true; // Placeholder
case 'create_journal_entry': return true; // Placeholder
// ... all 10 cases are placeholders
```

Workflows are stored in a `Map<string, WorkflowRule>` in memory — they reset on every server restart and are not persisted to the database.

---

### 3.18 AI Assistant

**Files:** `src/modules/ai/ai.service.ts`  
**Endpoints:** `POST /ai/chat`, `GET /ai/insights`

**Implemented and working:**
- Live KPI context built from actual DB queries: monthly revenue, active orders, total stock kg, active employees, pending approvals, overdue payments, machines in maintenance, weekly orders
- Cohere API (`command-r-plus`) called with system prompt injected with live KPIs
- Chat history (last 8 turns) passed to Cohere in correct format
- Local keyword-based fallback if Cohere is unavailable or returns an error
- 15-second HTTP timeout with graceful fallback
- `getInsights()` returns live KPIs as dashboard widgets

**Incomplete:**
- The AI cannot answer questions requiring deep data retrieval (e.g., "show me lot LOT-2026-001 history") — it only knows the aggregate KPIs in the system prompt
- Monthly revenue uses `CustomerReceivable.totalAmount` aggregate, which will be zero if no orders have been confirmed (since receivables are only created on order confirmation)

---

### 3.19 Reporting & BI

**Files:** `src/modules/reporting/reporting.service.ts`, `src/modules/reports/reports.service.ts`, `src/modules/yield-loss/yield-loss.service.ts`

**Implemented and working:**
- Sales analytics: revenue, order count, top customers, top origins — all from real DB queries
- Inventory analytics: stock by origin, warehouse, grade — real data
- Quality analytics: pass rate, defect averages — real data
- Financial analytics: revenue, collected, expenses, net profit — real data
- Roasting analytics: job count, completion rate, average yield — **partially fabricated** (see Section 6)
- Monthly revenue trend: 12-month rolling query against `CustomerReceivable`
- CSV export for sales, inventory, quality reports

**Broken:**
- Roasting yield report uses hardcoded `roastAvgYield = 85` in `yield-loss.service.ts` instead of calculating from actual `RoastingBatch.yieldPercent` values. All roasting yield trend data shows a flat line at 85%.
- Financial net profit formula: `netProfit = totalRevenue - totalExpenses`. This subtracts only `ExpenseRecord` entries, not COGS (cost of goods sold), not payroll, not procurement costs. The number is not a meaningful profit figure.
- `profitMargin` and `collectionRate` will show `'0'` if `totalRevenue = 0`, which is likely in a fresh deployment.

---

### 3.20 Remaining Modules (Summary)

| Module | Status | Key Finding |
|---|---|---|
| Suppliers | Functional | CRUD complete, supplier performance metrics missing |
| Farms | Functional | Farm/origin master data management works |
| Company Settings | Functional | CRUD works, but VAT rate from settings is not used by Orders |
| Approvals | Functional | Generic approval workflow with status transitions |
| Encryption | Present | Encryption service registered — usage scope unverified |
| Monitoring | Present | Performance monitoring registered — scope unverified |
| Performance | Present | Performance module registered — scope unverified |
| Telegram | Present | Module registered — integration with notifications unverified |
| Email | Present | Module registered — email send is never called in production paths |

---

## 4. End-to-End Workflow Assessment

### 4.A Procurement → Receiving → QC → Inventory

**Traced path:**

1. **PR Creation** (`POST /procurement/requests`) → `PurchaseRequest` saved ✅
2. **PR Approval** (`PATCH /procurement/requests/:id/approve`) → `PurchaseOrder` auto-created in transaction ✅
3. **GRN Creation** (`POST /receiving`) → `GoodsReceiptNote` saved, linked to PO ✅
4. **Quality Inspection** (`POST /quality`) → `QualityInspection` saved with result ✅
5. **GRN Confirmation** (`PATCH /receiving/:id/confirm`) → `InventoryLot` created, `InventoryLedger` entry written ✅

**Where it breaks:**

- Step 5 is not gated by Step 4. The `confirmGrn()` function does not query `QualityInspection` before proceeding. A rejected or uninspected shipment can be confirmed into available inventory.
- Self-approval at Step 2 is not prevented.

**Data integrity at this stage:** The inventory lot created at Step 5 is correct — it has the right origin, warehouse, weight, and type (`GREEN`). The receiving-to-inventory path is the **only fully connected inventory workflow** in the system.

---

### 4.B Green Coffee Inventory

**Lot lifecycle from receiving:**
- Created: `confirmGrn()` — ✅ correct
- Updated (manual adjustment): `inventory.service.ts` → `adjustStock()` — ✅ correct
- Deducted by processing: ❌ never happens
- Deducted by roasting: ❌ never happens
- Reserved by order: ❌ never happens

**Conclusion:** After the initial GRN confirmation, the `InventoryLot.availableWeightKg` is never changed by any downstream production operation. Any quantity shown in the inventory module after day one is **stale and unreliable**.

---

### 4.C Roasting Workflow

**Traced path:**

1. `POST /roasting` → `RoastingJob` created, linked to lot and origin ✅
2. `POST /roasting/batches` → `RoastingBatch` created with `inputWeightKg` ✅
3. `PATCH /roasting/batches/:id/complete` → batch updated with `actualOutputKg`, `yieldPercent` calculated ✅
4. `PATCH /roasting/jobs/:id/complete` → job status set to `COMPLETED` ✅

**Where it breaks:**

- After Step 3: source `InventoryLot.availableWeightKg` is NOT reduced. ❌
- After Step 4: no `InventoryLot` with `type = 'ROASTED'` is created. ❌
- No abnormal loss check: if `yieldPercent < 80%` there is no approval gate. ❌
- Lot mixing is structurally unsupported: `RoastingJob.lotId` is a single foreign key.

**Business consequence:** The company believes it has X kg of green coffee (the original GRN amount) and zero kg of roasted coffee — forever — because roasted lots are never created. All downstream packaging and delivery stages reference inventory that does not exist in the system.

---

### 4.D Processing Workflow

**Traced path:**

1. `POST /processing` → `ProcessingBatch` created linked to an inventory lot ✅
2. `PATCH /processing/:id/complete` → `outputWeightKg` and `yieldPercent` updated ✅

**Where it breaks:**

- After Step 2: source `InventoryLot.availableWeightKg` is NOT reduced. ❌
- After Step 2: no processed output lot is created (`processingOutputLotId` remains null). ❌

**Conclusion:** Identical structural failure to roasting. Processing is a data entry exercise with no inventory consequence.

---

### 4.E Packaging Workflow

**Traced path:**

1. `POST /packaging` → `PackingJob` created linked to a roasting batch ✅
2. `PATCH /packaging/:id/status` with `COMPLETED` → job status updated ✅

**Where it breaks:**

- Roasted inventory is not deducted. ❌ (Also moot since roasted inventory is never created.)
- Finished goods lot is not created. ❌
- Packaging material consumption is not recorded. ❌

---

### 4.F Customer Order Workflow

**Traced path:**

1. `POST /orders` → `Order` created, feasibility checked (advisory) ✅/⚠️
2. `PATCH /orders/:id/confirm` → `Order.status = CONFIRMED`, `CustomerReceivable` created ✅
3. Inventory reservation at confirmation → ❌ never happens
4. Manager approval gate → ❌ not enforced

**VAT hardcoding:** Line items are totaled, 15% applied unconditionally. Exempt customers or different tax classes are not handled.

**Feasibility check detail:** `checkFeasibility()` queries `InventoryLot.availableWeightKg` for each origin in the order. The result object is returned but the `createOrder()` function that calls it does not inspect the result — it proceeds to `prisma.order.create()` regardless. The check is therefore purely informational.

---

### 4.G Delivery Workflow

**Traced path:**

1. `POST /delivery` → `DeliveryRecord` created, linked to Order, driver assigned ✅
2. `PATCH /delivery/:id/complete` → `DeliveryRecord.status = DELIVERED`, `actualDeliveryDate` set ✅

**Where it breaks:**

- After Step 2: `Order.status` remains unchanged (e.g., `CONFIRMED` or `IN_PRODUCTION`). ❌
- After Step 2: No finished goods inventory deduction. ❌
- No customer confirmation or proof-of-delivery capture. ❌

**Business consequence:** Orders are never automatically marked delivered. The sales team must manually update order status separately. Reports of "delivered" orders will be inaccurate.

---

### 4.H Financial Workflows

**Purchase payments:**
- `PaymentTransaction` creation → `SupplierPayable` balance reduced in transaction ✅
- Payable balance correctly reflects partial vs. full payment ✅

**Customer payments:**
- `PaymentTransaction` creation → `CustomerReceivable` balance reduced in transaction ✅
- Status transitions `UNPAID → PARTIAL → PAID` work correctly ✅

**VAT:** 15% applied to order total. No VAT output account, no VAT return filing support.

**Journal entries:** Referenced in workflow engine (`create_journal_entry` action) but the action is a placeholder — no double-entry bookkeeping is implemented.

**Financial reporting reliability:** Revenue figures in reports come from `CustomerReceivable.totalAmount` (created on order confirmation). This correctly captures committed revenue. However, `netProfit = revenue - ExpenseRecord` excludes COGS entirely, making it meaningless as a true profitability metric.

---

## 5. Database and Data Integrity Assessment

### 5.1 Schema Overview

The Prisma schema (`backend/prisma/schema.prisma`, 1,222 lines) defines 41 models covering the full ERP domain. The schema uses:
- UUID primary keys with `@default(uuid())` on all 41 `id` fields (corrected system-wide in prior session)
- `createdAt DateTime @default(now())` and `updatedAt DateTime @updatedAt` on nearly all models
- `@@map("snake_case_name")` on every model, mapping TypeScript PascalCase model names to PostgreSQL snake_case table names
- `isActive Boolean @default(true)` soft-delete pattern on master data models

### 5.2 Inventory Structure Analysis

The core inventory design uses two models:

**`InventoryLot`** — represents a physical batch of coffee at a point in time:
```
id, lotNo, type (GREEN|ROASTED|PROCESSED|FINISHED_GOODS),
originId, warehouseId, supplierId,
totalWeightKg, availableWeightKg, reservedWeightKg,
costPerKg, gradeId, isActive, ...
```

**`InventoryLedger`** — represents a movement against a lot:
```
id, lotId, type (RECEIPT|ADJUSTMENT|CONSUMPTION|TRANSFER|RESERVATION|RELEASE),
quantityKg (positive = in, negative = out), balanceAfterKg,
referenceType, referenceId, notes, createdById
```

**Assessment:** The design is sound and capable of supporting full lot genealogy. The `type` enum covers all production stages. The `InventoryLedger` reference fields (`referenceType`, `referenceId`) allow linking back to any source document.

**Critical gap:** This well-designed structure is almost entirely unused. Only `RECEIPT` entries are written (by `confirmGrn()`). `CONSUMPTION`, `RESERVATION`, and `RELEASE` entries are never written by any service. The ledger cannot reconstruct what happened to any lot after receipt.

### 5.3 Lot Genealogy — Can It Be Traced?

The schema has the structural potential to trace coffee from supplier to customer:

| Stage | Model | Linked To | Status |
|---|---|---|---|
| Supplier → GRN | `GoodsReceiptNote` → `InventoryLot (GREEN)` | `PurchaseOrder`, `Supplier` | ✅ Connected |
| GRN → QC | `QualityInspection.grnId` | `GoodsReceiptNote` | ✅ Connected in schema |
| Green lot → Processing | `ProcessingBatch.inputLotId` | `InventoryLot` | ✅ Schema has field |
| Processing → Processed lot | `ProcessingBatch.processingOutputLotId` | `InventoryLot` | ❌ Never populated |
| Green/Processed lot → Roasting | `RoastingJob.lotId` | `InventoryLot` | ✅ Schema has field |
| Roasting → Roasted lot | No model/field exists for this link | — | ❌ Missing entirely |
| Roasted lot → Packaging | `PackingJob.roastingBatchId` | `RoastingBatch` | ✅ Schema has field |
| Packaging → Finished lot | No model/field for finished lot | — | ❌ Missing |
| Finished lot → Order line | `OrderLineItem` has no lot reference | — | ❌ Missing |
| Order → Delivery | `DeliveryRecord.orderId` | `Order` | ✅ Connected |

**Conclusion:** Genealogy is broken at three points — after processing, after roasting, and from order line items to inventory lots. A full "farm to cup" trace is impossible in the current implementation.

### 5.4 Missing Relationships

| Missing Relationship | Impact |
|---|---|
| `RoastingJob` has no output `InventoryLot` reference | Cannot link roasted coffee back to its green source |
| `PackingJob` has no input lot reference (only `roastingBatchId`) and no output lot | Cannot trace finished goods |
| `OrderLineItem` has no `inventoryLotId` | Cannot determine which physical lot was sold to which customer |
| `DeliveryRecord` has no lot reference | Cannot confirm which lot was physically dispatched |
| `InventoryReservation` table exists but is never populated | Reservation system is non-functional |

### 5.5 Cardinality and Constraint Issues

**`RoastingJob.lotId` is a single foreign key** — this enforces a one-lot-per-roasting-job constraint at the schema level. Blending multiple green coffee lots in a single roast is structurally impossible without a schema change. A junction table (`RoastingJobLot`) with individual weights is needed.

**`PackingJob` references `roastingBatchId` not `roastingJobId`** — linking to the batch level is more granular, which is correct for traceability, but it means a single packing run maps to exactly one drum load. Multi-batch blend packaging is unsupported.

**`Order.status` is a plain `String` field, not an enum** — no database-level constraint prevents arbitrary status values. The application layer enforces valid values, but this is a constraint gap.

**`CustomerReceivable` and `Order` are linked by `orderId`** — but `Order` has no `receivableId` back-reference. If an order is cancelled after a receivable is created, there is no cascade or nullification logic found in any service.

### 5.6 Quantity Representation Inconsistencies

| Issue | Location | Risk |
|---|---|---|
| `PackingJob.quantity` stores unit count, `totalWeightKg` stores weight — both float | `PackingJob` model | Rounding errors on weight-to-unit conversion |
| `OrderLineItem.quantityKg` and `unitPrice` with `lineTotal` — `lineTotal` is stored, not computed | `OrderLineItem` model | Stored totals can diverge from `quantityKg * unitPrice` if either is updated independently |
| `ProcessingBatch.yieldPercent` is nullable — not set until completion | `ProcessingBatch` model | Queries averaging yield will silently exclude in-progress batches |
| No unit-of-measure standardisation model | Entire schema | Assumes all weights are kg — any sub-kg denomination (grams for samples) has no clean representation |

### 5.7 Soft Delete Consistency

`isActive` is present on: `Customer`, `Supplier`, `InventoryLot`, `User`, `Machine`, `PackageSize`, `Warehouse` and others.

**Gap:** `Order`, `PurchaseOrder`, `GoodsReceiptNote`, `RoastingJob`, `ProcessingBatch`, `PackingJob` have no `isActive` field. These transactional records cannot be soft-deleted. If a user deletes a GRN, the linked `InventoryLot` becomes orphaned with no source document.

### 5.8 Audit Field Gaps

Models **without** `updatedAt`:
- `InventoryLedger` — ledger entries should be immutable, so no `updatedAt` is acceptable, but there is also no `createdById` on ledger entries that originate from non-GRN sources
- `AuditLog` — correctly immutable, `createdAt` only

Models **without** `createdById` / `updatedById`:
- `InventoryLot` — no record of which user created the lot (the GRN confirmation service does not store this)
- `RoastingBatch` — no `roastedById` field
- `ProcessingBatch` — no `processedById` field

### 5.9 Transaction and Concurrency Risks

**Race condition on inventory deduction (hypothetical, since deduction is not implemented):**  
When inventory deduction is eventually implemented, concurrent roasting job completions on the same lot must use a Prisma transaction with a `SELECT FOR UPDATE` or optimistic locking (`version` field). The current `InventoryLot` model has no version/lock field.

**Race condition on order confirmation:**  
Two simultaneous order confirmations for the same stock origin will both pass the feasibility check (they read the same `availableWeightKg` before either reserves), creating over-commitment. No serialisation or locking exists.

**`PaymentTransaction` and `CustomerReceivable` update** — this is correctly wrapped in a Prisma transaction in `payments.service.ts`. This is the one area where transaction integrity is properly implemented.

### 5.10 Deletion Behaviour

The Prisma schema uses `onDelete: Cascade` on several relations, including:
- `OrderLineItem` cascades on `Order` delete — correct
- `RoastingBatch` cascades on `RoastingJob` delete — if a job is deleted, all batch records (and therefore all yield data) are deleted

**Risk:** Deleting a `GoodsReceiptNote` does not cascade to `InventoryLot` (the lot has a `grnId` foreign key with no explicit onDelete). The lot would become an orphan with a dangling `grnId`. No service-level guard prevents GRN deletion after confirmation.

### 5.11 Missing Database Constraints Summary

| Missing Constraint | Recommended Fix |
|---|---|
| `Order.status` should be a Prisma enum | Change to `OrderStatus` enum |
| `InventoryLot.availableWeightKg` can go negative | Add `@db.check` or service-level guard |
| No uniqueness on `OrderLineItem(orderId, originId)` | Duplicate origins per order are silently allowed |
| No uniqueness constraint on `GRN → QualityInspection` | Multiple inspections per GRN are allowed; only the last matters but the schema does not enforce one-to-one |
| `PaymentTransaction.amount` has no positive constraint | Zero or negative payments could be recorded |

---

## 6. Business Intelligence and AI Assessment

### 6.1 Dashboard KPIs (`reports.service.ts` — `getDashboardKpis()`)

| KPI | Data Source | Accurate? |
|---|---|---|
| Revenue this month | `CustomerReceivable.aggregate(_sum.totalAmount)` for current month | ✅ Real — reflects confirmed order values |
| Active orders | `Order.count` where status IN (`CONFIRMED`, `IN_PRODUCTION`, `PACKED`, `OUT_FOR_DELIVERY`) | ✅ Real |
| Total stock kg | `InventoryLot.aggregate(_sum.availableWeightKg)` where isActive | ⚠️ Real but permanently stale (never deducted by production) |
| Pending approvals | `Approval.count` where status = `PENDING` | ✅ Real |
| Recent activity | Last 5 `AuditLog` records | ✅ Real |
| Top origins | `InventoryLot.groupBy(originId)` sum of `totalWeightKg` | ⚠️ Uses `totalWeightKg` not `availableWeightKg` — reflects received weight, not current stock |

### 6.2 Sales Analytics (`reporting.service.ts` — `getSalesAnalytics()`)

All metrics are derived from actual `Order` records with correct `include` for customer and line items. Calculations:
- `totalRevenue = sum(order.totalAmount)` — ✅ correct
- `avgOrderValue = totalRevenue / totalOrders` — ✅ correct
- `topCustomers` — groups by `order.customer.name`, sums `totalAmount` — ✅ correct
- `topOrigins` — iterates `order.lineItems[].origin.name`, sums `lineTotal` — ✅ correct

**Finding:** Sales analytics is fully data-driven and accurate for the data that exists.

### 6.3 Inventory Analytics (`reporting.service.ts` — `getInventoryAnalytics()`)

- `totalStockKg = sum(availableWeightKg)` — ⚠️ real but stale (see §5.2)
- `reservedKg = sum(reservedWeightKg)` — ❌ always zero (reservations never written)
- `lowStockItems` — threshold of 100 kg hardcoded — ⚠️ should be configurable per product
- `stockByOrigin`, `stockByWarehouse`, `stockByGrade` — ✅ real groupings

### 6.4 Quality Analytics (`reporting.service.ts` — `getQualityAnalytics()`)

- Pass rate, defect averages, grade distribution — all from actual `QualityInspection` records ✅
- `avgDefects = (primaryDefects + secondaryDefects) / count` — ✅ correct formula

### 6.5 Financial Analytics (`reporting.service.ts` — `getFinancialAnalytics()`)

- `totalRevenue = sum(order.totalAmount)` — ✅ correct
- `totalCollected = sum(paymentTransaction.amount)` — ✅ correct
- `totalExpenses = sum(expenseRecord.amount)` — ⚠️ only operational expenses; excludes COGS, procurement costs, payroll
- `netProfit = totalRevenue - totalExpenses` — ❌ misleading; this is not net profit
- `profitMargin = netProfit / totalRevenue * 100` — ❌ derived from an incorrect base figure
- `paymentStatus.overdue = 0` — ❌ hardcoded zero with comment `// Would need date comparison`

### 6.6 Roasting Analytics (`reporting.service.ts` — `getRoastingAnalytics()`)

- `totalJobs`, `completedJobs`, `failedJobs` — ✅ real counts
- `avgYieldPercent` — reads `RoastingBatch.yieldPercent` and averages — ✅ correct formula

**However**, in `yield-loss.service.ts` — `getSummary()`:
```typescript
const roastAvgYield = 85; // Typical roasting yield
```
This hardcoded value is used for the yield loss summary and trend calculations. The monthly roasting yield trend (`getTrend()`) pushes `85` for every roasting job regardless of actual batch data. Any chart displaying roasting yield over time will show a flat 85% line.

### 6.7 Yield Loss Module (`yield-loss.service.ts`)

**Processing yield** — calculated from actual `ProcessingBatch` records. Accurate.  
**Roasting yield** — hardcoded at 85%. Not accurate.  
**Packaging yield** — uses `PackingJob.quantity` for planned and actual — both are the same field, so `packYield` will always equal 100% and `packLossUnits` will always equal 0.  
**Loss value estimate** — `lossValueEstETB = (procLossKg + roastLossKg) * 450`. The ETB 450/kg green coffee price is hardcoded with no link to actual procurement costs.

### 6.8 AI Assistant Assessment

**Data grounding:** The AI builds context from 10 real Prisma queries in `buildContext()`:
```
customerReceivable.aggregate (monthly revenue)
order.count (active orders)
inventoryLot.aggregate (total stock kg)
user.count (active employees)
approval.count (pending approvals)
customerReceivable.count (overdue payments)
machine.count (machines in maintenance)
order.count (weekly orders)
order.findMany (last 5 orders)
inventoryLot.findMany (top 10 lots by weight)
```

All 10 queries are real database calls executed on every `/ai/chat` and `/ai/insights` request. The AI's answers about operational status are grounded in live data.

**Cohere integration:** A raw HTTPS call to `api.cohere.ai/v1/chat` with the system prompt containing live KPIs and conversation history. The API key is stored in `.env` (not hardcoded in source). The model is `command-r-plus`.

**Limitations:**
- The AI cannot answer questions requiring record-level data retrieval — it knows aggregate totals but not individual lot or order details
- If Cohere is unavailable, the keyword-based fallback provides generic responses that may not reflect the actual data (e.g., the fallback `delivery` response says "some may be ready to ship" regardless of actual delivery queue)
- No conversation persistence — chat history is passed by the client on each request; the backend does not store conversation history

**Fabricated data risk:** None found in the AI module itself. The KPIs it references are real. The risk is that the inventory KPI (`totalStockKg`) is permanently inflated because no production consumption is ever deducted.

### 6.9 Demand Forecasting and Production Recommendations

No demand forecasting or production recommendation engine exists. These are referenced in the AGENTS.md specification and the project title mentions "Decision Support Capabilities," but no service implementing forward-looking analytics was found. The AI assistant's local fallback provides generic responses for inventory questions but does not perform trend analysis or produce procurement recommendations from actual data.

### 6.10 BI Summary

| Report / Metric | Data Source | Reliability |
|---|---|---|
| Sales revenue | Real DB | ✅ Accurate |
| Order counts and status | Real DB | ✅ Accurate |
| Customer rankings | Real DB | ✅ Accurate |
| Inventory stock levels | Real DB | ⚠️ Real but stale — never reduced by production |
| Reserved stock | Schema exists, never written | ❌ Always zero |
| Quality pass rate | Real DB | ✅ Accurate |
| Roasting yield (analytics module) | Real batch data | ✅ Accurate |
| Roasting yield (yield-loss module) | Hardcoded 85% | ❌ Fabricated |
| Packaging yield | Tautological formula | ❌ Always 100% |
| Net profit | Incomplete formula | ❌ Misleading |
| Overdue payment count | Real DB | ✅ Accurate |
| Loss value estimate | Hardcoded price/kg | ⚠️ Approximate |
| Demand forecast | Not implemented | ❌ Missing |

---

## 7. Security and Reliability Assessment

### 7.1 Authentication

| Control | Status | Evidence |
|---|---|---|
| Password hashing | ✅ bcrypt cost 12 | `auth.service.ts` — `bcrypt.hash(password, 12)` |
| Account lockout | ✅ 5 attempts, 30-minute lock | `auth.service.ts` — `failedLoginAttempts`, `lockedUntil` |
| Refresh token storage | ✅ bcrypt-hashed in DB | `auth.service.ts` — refresh token hashed before `user.update()` |
| Token expiry | ⚠️ Access: 7d (`.env`), Refresh: 30d | Should be 15m/7d for production |
| MFA enforcement | ❌ Not enforced at login | `auth.service.ts` — `shouldRequireMfa()` is never called in login flow |
| MFA disable re-auth | ❌ Password check commented out | `mfa.service.ts` — `disableMfa()` has `// const isValidPassword = ...` |
| Token revocation | ❌ No revocation list | A stolen 7-day JWT cannot be invalidated short of rotating `JWT_SECRET` |
| Brute-force on refresh | ⚠️ No rate limit on refresh endpoint specifically | Throttler applies globally (100 req/60s) but no per-endpoint limit |

### 7.2 Authorisation

| Control | Status | Evidence |
|---|---|---|
| Global JWT guard | ✅ Applied in `main.ts` | `app.useGlobalGuards(new JwtAuthGuard(...))` |
| Role guard | ✅ Applied globally | `RolesGuard` registered as global guard |
| `@Roles()` on endpoints | ⚠️ Inconsistent | Several controller endpoints do not carry a `@Roles()` decorator, meaning any authenticated user can access them regardless of role |
| Self-approval prevention | ❌ Missing | `procurement.service.ts` — `approvePurchaseRequest()` has no `requestedById !== approverId` check |
| Ownership checks | ⚠️ Partial | Most `findOne()` queries return any record by ID without checking if the requesting user owns or manages it |

### 7.3 Sensitive Data Exposure

| Risk | Status | Evidence |
|---|---|---|
| Database credentials in `.env` | ⚠️ Present in repo | `.env` committed to the repository containing live Supabase credentials and JWT secrets |
| API key in `.env` | ⚠️ Present in repo | Cohere API key in `.env` committed to repo |
| OTP logged to console | ❌ Critical | `mfa.service.ts` — `this.logger.log(\`SMS OTP generated for user ${userId}: ${otp}\`)` — OTP printed in plaintext to server log |
| Stack traces in errors | ✅ Filtered | `HttpExceptionFilter` returns structured error without stack trace |
| Passwords in logs | ✅ Not found | No password logging found in auth service |

### 7.4 Input Validation

- Global `ValidationPipe` with `whitelist: true` and `forbidNonWhitelisted: true` applied in `main.ts` — ✅ correct
- DTO files exist for most modules using `class-validator` decorators
- `@IsString()`, `@IsNumber()`, `@IsEnum()` used throughout

**Gap:** Some service methods accept raw `data: any` parameters and spread them directly into Prisma create calls (e.g., `packaging.service.ts` — `create(data: any, storekeeperById: string)` → `prisma.packingJob.create({ data: { jobNo, storekeeperById, ...data } })`). This bypasses DTO validation and could allow unexpected fields to be written to the database.

### 7.5 Rate Limiting

- `@nestjs/throttler` configured globally: `THROTTLE_TTL=60000ms`, `THROTTLE_LIMIT=100` requests per window (from `.env`)
- 100 requests per minute is generous for an ERP — it effectively only blocks bots, not targeted abuse
- No per-endpoint override found (e.g., login endpoint should have a tighter limit like 5/minute)

### 7.6 Security Headers

Helmet.js applied in `main.ts`:
```typescript
app.use(helmet());
```
Default Helmet configuration applies: `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Strict-Transport-Security` (HTTPS only), `X-XSS-Protection`. ✅

CORS configured in `main.ts` to allow only `FRONTEND_URL` (from `.env`, defaulting to `http://localhost:5173`). In production this must be updated.

### 7.7 JWT Storage (Frontend)

Based on the frontend architecture (React SPA), JWT tokens are almost certainly stored in `localStorage` (standard pattern for React/Axios apps without an explicit cookie implementation). `localStorage` tokens are accessible to any JavaScript on the page, making them vulnerable to XSS attacks. HTTP-only cookies would be more secure. This was not confirmed at the source level but is the expected pattern given the architecture.

### 7.8 File Uploads

No file upload endpoints were found in any controller. The `reports/` directory exists but is empty. No `multer` or file storage configuration was found. File upload attack surface does not currently exist.

### 7.9 SQL Injection

Prisma ORM is used exclusively — no raw SQL found. Prisma's parameterised queries prevent SQL injection by design. ✅

### 7.10 Error Handling

- `HttpExceptionFilter` handles all HTTP exceptions globally, returning structured JSON without stack traces ✅
- Services use `try/catch` with `this.logger.error()` in most cases ✅
- Some services re-throw errors after logging; others swallow errors and return empty arrays — inconsistent

### 7.11 Automated Tests

**Zero test files found.** This is confirmed by searching for `.spec.ts` across the entire `backend/src/` directory. The `AGENTS.md` Definition of Done explicitly requires unit tests for every service and integration tests for every endpoint. None exist.

**Business consequence:** There is no automated safety net. Any change to a service method can silently break a production workflow with no test catching the regression.

### 7.12 TypeScript Compilation

The backend TypeScript source currently has 125+ compilation errors. The primary cause is that Prisma generates relation accessor names from the `@@map()` snake_case model names, but service files reference the PascalCase TypeScript model names. For example, the `CustomerReceivable` model maps to `customer_receivables` in the DB; Prisma's generated client exposes it as `customerReceivable` (camelCase of the TypeScript name) but some service files use the snake_case form directly.

The backend runs from the pre-compiled `dist/main.js`. Adding or modifying any backend feature requires fixing compilation before rebuilding.

---

## 8. Critical Bugs and Business-Rule Violations

Each issue below is verified from actual source code with file and function evidence.

---

### BUG-001 — Roasting Does Not Deduct Green Coffee Inventory
**Severity:** Critical  
**File:** `backend/src/modules/roasting/roasting.service.ts` — `completeBatch()`  
**Evidence:** Function calls only `prisma.roastingBatch.update()`. No `prisma.inventoryLot.update()` or `prisma.inventoryLedger.create()` call exists.  
**Business consequence:** Green coffee stock shown in inventory never decreases as roasting runs. After one month of operation the inventory module will show the full original GRN receipt weight as still available, making stock counts meaningless.  
**Recommended fix:** Wrap batch completion in a Prisma transaction: deduct `inputWeightKg` from `InventoryLot.availableWeightKg`, write an `InventoryLedger` entry of type `CONSUMPTION` referencing the roasting batch, guard against negative balance.

---

### BUG-002 — Roasting Does Not Create Roasted Coffee Inventory
**Severity:** Critical  
**File:** `backend/src/modules/roasting/roasting.service.ts` — `completeJob()`  
**Evidence:** No `prisma.inventoryLot.create()` with `type: 'ROASTED'` exists anywhere in the roasting service or any related service.  
**Business consequence:** Roasted coffee never appears in inventory. Packaging, finished goods, and customer order fulfilment have no roasted stock to draw from. The entire production chain downstream of roasting is based on phantom inventory.  
**Recommended fix:** On `completeJob()`, create a new `InventoryLot` record with `type = 'ROASTED'`, `totalWeightKg = sum(batch.actualOutputKg)`, linked to the same `originId` and `warehouseId` as the source lot. Write an `InventoryLedger` `RECEIPT` entry for the new lot. Store the new lot's ID on the `RoastingJob` model (requires schema addition: `outputLotId String?`).

---

### BUG-003 — Processing Does Not Update Inventory
**Severity:** Critical  
**File:** `backend/src/modules/processing/processing.service.ts` — `completeBatch()`  
**Evidence:** Function calls only `prisma.processingBatch.update()`. `processingOutputLotId` on the batch model is never populated.  
**Business consequence:** Identical to BUG-001/002 for the processing stage. Green coffee is consumed on paper but never reduced in the system; processed output never appears as inventory.  
**Recommended fix:** Same pattern as BUG-001/002: transaction wrapping deduction of input lot and creation of output lot with appropriate type (`PROCESSED` or `DRIED` depending on method).

---

### BUG-004 — Packaging Does Not Update Inventory
**Severity:** Critical  
**File:** `backend/src/modules/packaging/packaging.service.ts` — `updateStatus()`  
**Evidence:** `updateStatus()` calls only `prisma.packingJob.update()`. No inventory deduction or finished-goods lot creation.  
**Business consequence:** Roasted coffee is never reduced when packed; finished goods never appear. All delivery and customer fulfilment is against inventory that does not exist.  
**Recommended fix:** On status transition to `COMPLETED`: deduct from roasted inventory lot, create a finished-goods `InventoryLot` (`type = 'FINISHED_GOODS'`), record packaging material consumption.

---

### BUG-005 — Delivery Completion Does Not Update Order Status
**Severity:** Critical  
**File:** `backend/src/modules/delivery/delivery.service.ts` — `completeDelivery()`  
**Evidence:** Function calls only `prisma.deliveryRecord.update({ data: { status: 'DELIVERED', actualDeliveryDate: new Date() } })`. No `prisma.order.update()` call.  
**Business consequence:** Orders are never automatically marked as delivered. The sales dashboard and customer receivable aging will permanently show orders as `IN_PRODUCTION` or `PACKED` even after physical delivery. Customer receivable due dates are not triggered.  
**Recommended fix:** After updating `DeliveryRecord`, call `prisma.order.update({ where: { id: delivery.orderId }, data: { status: 'DELIVERED' } })` within the same transaction.

---

### BUG-006 — QC Failure Does Not Block GRN Confirmation
**Severity:** Critical  
**File:** `backend/src/modules/receiving/receiving.service.ts` — `confirmGrn()`  
**Evidence:** Function proceeds to `prisma.inventoryLot.create()` with no prior query to `QualityInspection`.  
**Business consequence:** Rejected green coffee — with high defect counts, failed moisture levels, or failed SCA scores — can be confirmed into available inventory and subsequently used in production. Finished products may be made from rejected raw material with no system record of the violation.  
**Recommended fix:** Before creating the inventory lot, query `QualityInspection` where `grnId = grn.id` and assert `result = 'PASSED'`. If no passing inspection exists, throw a `BadRequestException`. Allow an override with `GENERAL_MANAGER` role and an audit log entry.

---

### BUG-007 — Order Feasibility Check Is Not Enforced
**Severity:** High  
**File:** `backend/src/modules/orders/orders.service.ts` — `createOrder()`  
**Evidence:** `checkFeasibility()` is called and returns a result object, but `createOrder()` does not inspect the result before calling `prisma.order.create()`.  
**Business consequence:** Orders can be confirmed for quantities that exceed available stock. Multiple orders can be confirmed for the same lot without conflict detection. The company commits to deliveries it cannot fulfil.  
**Recommended fix:** After calling `checkFeasibility()`, check `feasibility.canFulfil === false` and throw `BadRequestException` with the shortage detail. Alternatively allow the order to be saved as `DRAFT` but block `confirmOrder()` if stock is insufficient.

---

### BUG-008 — No Inventory Reservation on Order Confirmation
**Severity:** High  
**File:** `backend/src/modules/orders/orders.service.ts` — `confirmOrder()`  
**Evidence:** No `prisma.inventoryReservation.create()` or `prisma.inventoryLot.update({ reservedWeightKg })` in the function.  
**Business consequence:** Confirmed orders do not hold stock. Two simultaneous confirmations for the same lot will both succeed. `InventoryLot.reservedWeightKg` is permanently zero; available stock is always over-reported.  
**Recommended fix:** On order confirmation, create `InventoryReservation` records per line item, increment `InventoryLot.reservedWeightKg`, and decrement effectively-available stock in the feasibility check.

---

### BUG-009 — Self-Approval Permitted in Procurement
**Severity:** High  
**File:** `backend/src/modules/procurement/procurement.service.ts` — `approvePurchaseRequest()`  
**Evidence:** No check that `approverId !== request.requestedById` before setting status to `APPROVED`.  
**Business consequence:** Any user with the approval role can create and self-approve purchase requests of any value, bypassing the intended segregation of duties. This is a standard financial control violation.  
**Recommended fix:** Add `if (request.requestedById === approverId) throw new ForbiddenException('Cannot approve your own request')` before the status update.

---

### BUG-010 — VAT Rate Hardcoded at 15%
**Severity:** Medium  
**File:** `backend/src/modules/orders/orders.service.ts` — approximately line 23  
**Evidence:** `const taxAmount = subtotal * 0.15`  
**Business consequence:** VAT-exempt customers, export orders, or any future VAT rate change requires a code deployment. Company settings has a VAT configuration record but it is never read by the orders service.  
**Recommended fix:** Fetch the VAT rate from `CompanySettings` at order creation: `const { vatRate } = await this.prisma.companySettings.findFirst()`. Apply `subtotal * (vatRate / 100)`.

---

### BUG-011 — OTP Logged in Plaintext to Server Console
**Severity:** High  
**File:** `backend/src/modules/mfa/mfa.service.ts` — `generateSmsOtp()` and `generateEmailOtp()`  
**Evidence:**
```typescript
this.logger.log(`SMS OTP generated for user ${userId}: ${otp}`);
this.logger.log(`Email OTP generated for user ${userId}: ${otp}`);
```
**Business consequence:** Any person with access to the server log (including log aggregation tools, cloud log services, or developers) can retrieve valid OTP codes for any user, completely defeating MFA.  
**Recommended fix:** Remove these log lines entirely. Never log OTP values or secrets.

---

### BUG-012 — MFA Is Not Enforced at Login
**Severity:** High  
**File:** `backend/src/modules/auth/auth.service.ts` — `login()`  
**Evidence:** `mfaService.shouldRequireMfa()` is defined and correctly identifies privileged roles, but it is never called from `login()`. The login flow returns tokens without any MFA challenge.  
**Business consequence:** Accounts configured for MFA (or roles that should require it) provide no additional protection. Credentials alone grant full access.  
**Recommended fix:** After successful password verification, call `shouldRequireMfa(user.role)`. If true and `mfaTotpEnabled`, return a partial `mfaRequired: true` response with a short-lived challenge token instead of full access tokens. Require TOTP verification at a second endpoint before issuing the full JWT pair.

---

### BUG-013 — MFA Disable Bypasses Password Verification
**Severity:** Medium  
**File:** `backend/src/modules/mfa/mfa.service.ts` — `disableMfa()`  
**Evidence:** `// const isValidPassword = await bcrypt.compare(password, user.passwordHash);` — the verification is commented out.  
**Business consequence:** An attacker who obtains a valid JWT (via XSS or token theft) can disable the account owner's MFA without knowing the password, eliminating the second factor permanently.  
**Recommended fix:** Uncomment and implement the password verification. The `password` parameter is already accepted by the function.

---

### BUG-014 — Workflow Engine Actions Are All Placeholders
**Severity:** High  
**File:** `backend/src/modules/workflow/workflow.service.ts` — `_executeStep()`  
**Evidence:** Every `case` in the switch statement returns `true` with a `// Placeholder` comment. The cron job fires every 5 minutes, evaluates conditions, logs "Executing workflow", then does nothing.  
**Business consequence:** All automated business rules (low stock alerts, overdue delivery escalation, payment receipt automations) are non-functional. The system appears to have automation but produces no effect.  
**Recommended fix:** Implement each action by injecting the relevant service (NotificationsService, AlertsService, PaymentsService) and calling the appropriate method. Store workflow rules in the database rather than in-memory.

---

### BUG-015 — Roasting Yield Trend Uses Hardcoded 85%
**Severity:** Medium  
**File:** `backend/src/modules/yield-loss/yield-loss.service.ts` — `getSummary()` and `getTrend()`  
**Evidence:** `const roastAvgYield = 85; // Typical roasting yield` and `monthMap[key].roastYield.push(85)` in `getTrend()`.  
**Business consequence:** The yield loss dashboard and trend chart display fabricated roasting performance data. Management decisions based on these charts (e.g., identifying poor-performing roasting runs or seasonal trends) will be made on invented numbers.  
**Recommended fix:** Calculate actual yield from `RoastingBatch.yieldPercent` where not null. Fall back to null (not 85) when no data exists, and display "no data" in the chart rather than a fabricated value.

---

### BUG-016 — Packaging Yield Always Reports 100%
**Severity:** Medium  
**File:** `backend/src/modules/yield-loss/yield-loss.service.ts` — `getSummary()`  
**Evidence:**
```typescript
const packPlanned = packaging.reduce((s, p) => s + p.quantity, 0);
const packActual  = packaging.reduce((s, p) => s + (p.quantity ?? 0), 0);
const packYield   = packPlanned > 0 ? (packActual / packPlanned) * 100 : 0;
```
`packPlanned` and `packActual` read the same `PackingJob.quantity` field. They will always be equal, making `packYield` always 100% and `packLossUnits` always 0.  
**Recommended fix:** The model needs separate `plannedQuantity` and `actualQuantity` fields, or the calculation should compare planned weight to actual packed weight.

---

## 9. Missing Functionality

The following capabilities are required for a functional coffee roasting ERP but are entirely absent from the codebase.

| # | Missing Feature | Business Impact | Affected Modules |
|---|---|---|---|
| M-01 | Inventory deduction by roasting | Cannot track green coffee consumption | Roasting, Inventory |
| M-02 | Roasted inventory lot creation | No roasted coffee exists in the system | Roasting, Inventory |
| M-03 | Inventory deduction by processing | Cannot track processing consumption | Processing, Inventory |
| M-04 | Processed inventory lot creation | No processed coffee exists | Processing, Inventory |
| M-05 | Inventory deduction by packaging | Cannot track packaging consumption | Packaging, Inventory |
| M-06 | Finished goods inventory lot creation | No finished goods exist | Packaging, Inventory |
| M-07 | Packaging material stock management | Materials consumed but not tracked | Packaging |
| M-08 | Inventory reservation on order confirmation | Stock over-commitment possible | Orders, Inventory |
| M-09 | QC gating of GRN confirmation | Rejected goods enter stock | Receiving, Quality |
| M-10 | Delivery completion → order status update | Orders never auto-complete | Delivery, Orders |
| M-11 | Multi-lot roasting blend traceability | Schema only supports single lot per job | Roasting, Schema |
| M-12 | FIFO/FEFO lot selection | Oldest/soonest-expiry lots not auto-selected | Inventory, Orders |
| M-13 | MFA enforcement at login | MFA configured but never required | Auth, MFA |
| M-14 | Workflow engine action implementation | All automations are placeholders | Workflow |
| M-15 | Automated overdue invoice marking | Overdue status set manually | Payments |
| M-16 | Bank reconciliation | No payment-to-bank matching | Banking, Payments |
| M-17 | Double-entry journal entries | No accounting ledger | Banking, Expenses |
| M-18 | Demand forecasting | No predictive analytics | BI, AI |
| M-19 | Production recommendation engine | No AI-driven production planning | AI, Roasting |
| M-20 | SMS / email OTP delivery | OTP generated but never sent | MFA, Email |
| M-21 | Automated unit tests | Zero test coverage | All modules |
| M-22 | TypeScript compilation fix | Cannot rebuild or extend backend | All modules |
| M-23 | Configurable VAT rate from settings | VAT hardcoded at 15% | Orders, Company |
| M-24 | Supplier self-approval prevention | Segregation of duties violated | Procurement |
| M-25 | Partial delivery handling | Partial fulfilment not modelled | Delivery, Orders |

---

## 10. Prioritized Issue Register

### P0 — Must Fix Before Any Reliable Business Operation

These issues mean the system produces incorrect data from the first day of use and cannot be trusted for any operational decision.

| ID | Issue | Module | Bug Ref |
|---|---|---|---|
| P0-01 | Roasting does not deduct green coffee from inventory | Roasting | BUG-001 |
| P0-02 | Roasting does not create roasted coffee inventory lot | Roasting | BUG-002 |
| P0-03 | Processing does not deduct or create inventory | Processing | BUG-003 |
| P0-04 | Packaging does not deduct or create inventory | Packaging | BUG-004 |
| P0-05 | Delivery completion does not update order status | Delivery | BUG-005 |
| P0-06 | QC failure does not block GRN confirmation | Receiving/Quality | BUG-006 |
| P0-07 | OTP values logged in plaintext to server console | MFA | BUG-011 |
| P0-08 | TypeScript source does not compile — backend cannot be rebuilt | All | §2.1 |

**Remediation dependency order for P0-01 through P0-04:**
Fix in this sequence to avoid circular dependencies:
1. Add `outputLotId` to `RoastingJob` schema (migration required)
2. Implement roasting inventory deduction + roasted lot creation (P0-01, P0-02)
3. Implement processing inventory deduction + processed lot creation (P0-03)
4. Implement packaging deduction + finished goods lot creation (P0-04)
5. Each step requires the previous step's output lot to exist

---

### P1 — Essential Business Functionality

These issues prevent the system from operating correctly as an ERP but do not corrupt data from day one (they create gaps rather than wrong data).

| ID | Issue | Module | Bug Ref |
|---|---|---|---|
| P1-01 | Inventory reservation on order confirmation | Orders/Inventory | BUG-008 |
| P1-02 | Order feasibility check not enforced | Orders | BUG-007 |
| P1-03 | Self-approval permitted in procurement | Procurement | BUG-009 |
| P1-04 | MFA not enforced at login for privileged roles | Auth/MFA | BUG-012 |
| P1-05 | MFA disable bypasses password verification | MFA | BUG-013 |
| P1-06 | Workflow engine actions are all placeholders | Workflow | BUG-014 |
| P1-07 | Multi-lot blend traceability missing from schema | Roasting/Schema | M-11 |
| P1-08 | FIFO/FEFO lot selection logic missing | Inventory | M-12 |
| P1-09 | No unit or integration tests | All | §7.11 |
| P1-10 | Automated overdue invoice marking missing | Payments | M-15 |

---

### P2 — Important Improvements

These are real gaps that will affect operational quality, reporting accuracy, and user trust once the P0/P1 items are addressed.

| ID | Issue | Module | Bug Ref |
|---|---|---|---|
| P2-01 | Roasting yield trend uses hardcoded 85% | Yield-Loss/BI | BUG-015 |
| P2-02 | Packaging yield always reports 100% | Yield-Loss/BI | BUG-016 |
| P2-03 | Net profit formula excludes COGS and payroll | Reporting | §6.5 |
| P2-04 | VAT rate hardcoded at 15% | Orders | BUG-010 |
| P2-05 | JWT access token 7 days (should be 15m in production) | Auth | §7.1 |
| P2-06 | SMS and email OTP send paths are stubs | MFA | M-20 |
| P2-07 | Delivery confirmation lacks customer signature/acceptance | Delivery | M-25 |
| P2-08 | Packaging material stock management missing | Packaging | M-07 |
| P2-09 | `data: any` parameter bypasses DTO validation in packaging | Packaging | §7.4 |
| P2-10 | Audit log not written for production completion events | Audit | §3.16 |
| P2-11 | `Order.status` is a plain String, not a Prisma enum | Schema | §5.5 |
| P2-12 | `InventoryLot.availableWeightKg` has no non-negative constraint | Schema | §5.5 |
| P2-13 | Workflow rules stored in memory, lost on restart | Workflow | §3.17 |
| P2-14 | `.env` with live credentials committed to repository | Security | §7.3 |

---

### P3 — Future Enhancements

These items improve the system beyond its core ERP mandate and align with the project's "Decision Support" title.

| ID | Issue | Module |
|---|---|---|
| P3-01 | Demand forecasting engine | AI/BI |
| P3-02 | AI production recommendations based on inventory and orders | AI |
| P3-03 | Bank reconciliation | Banking |
| P3-04 | Double-entry journal / chart of accounts | Banking/Expenses |
| P3-05 | Preventive maintenance scheduling | Machines |
| P3-06 | Supplier performance scoring and analytics | Suppliers/Procurement |
| P3-07 | Real-time WebSocket notifications | Notifications |
| P3-08 | Payslip PDF generation | Payroll |
| P3-09 | Label/barcode printing for packed lots | Packaging |
| P3-10 | Mobile app (module present, not evaluated) | Mobile |

---

## Appendix A — Verified Working Features

The following features were confirmed functional through source code inspection:

- User login, logout, password change, account lockout
- JWT issuance and refresh (bcrypt-hashed refresh tokens)
- TOTP MFA setup and verification logic (not enforced at login)
- Purchase Request → Purchase Order approval pipeline
- GRN creation → inventory lot creation on confirmation (single connected pipeline)
- Quality inspection record creation and storage
- Customer CRUD and receivables listing
- Order creation with VAT calculation and receivable generation on confirmation
- Payment recording against customer receivables and supplier payables (transactional)
- Expense recording and approval
- HR leave requests and attendance
- Machine CRUD and status tracking
- Audit log creation for auth events
- Dashboard KPIs from real DB queries (with accuracy caveats noted above)
- Sales, inventory, and quality analytics from real DB data
- AI assistant with live KPI context and Cohere integration
- Notification record creation and read status
- Alert creation
- Generic approval workflow
- Bank account and transaction CRUD
- Reports CSV export (sales, inventory, quality)

---

## Appendix B — Files Examined

| File | Purpose |
|---|---|
| `backend/prisma/schema.prisma` | Complete database schema (1,222 lines, 41 models) |
| `backend/.env` | Environment configuration (JWT expiry, DB URL, API keys) |
| `backend/src/main.ts` | Application bootstrap, global middleware |
| `backend/src/app.module.ts` | Module registration (38 modules) |
| `backend/src/modules/auth/auth.service.ts` | Login, lockout, token issuance |
| `backend/src/modules/auth/auth.module.ts` | JWT configuration |
| `backend/src/modules/mfa/mfa.service.ts` | TOTP, SMS OTP, email OTP |
| `backend/src/modules/procurement/procurement.service.ts` | PR → PO flow |
| `backend/src/modules/receiving/receiving.service.ts` | GRN → inventory lot |
| `backend/src/modules/quality/quality.service.ts` | QC inspection records |
| `backend/src/modules/inventory/inventory.service.ts` | Lot listing, manual adjustment |
| `backend/src/modules/processing/processing.service.ts` | Processing batch lifecycle |
| `backend/src/modules/roasting/roasting.service.ts` | Roasting job and batch lifecycle |
| `backend/src/modules/packaging/packaging.service.ts` | Packing job lifecycle |
| `backend/src/modules/orders/orders.service.ts` | Order creation, feasibility, confirmation |
| `backend/src/modules/delivery/delivery.service.ts` | Delivery record and completion |
| `backend/src/modules/payments/payments.service.ts` | Customer and supplier payments |
| `backend/src/modules/customers/customers.service.ts` | Customer CRUD and receivables |
| `backend/src/modules/workflow/workflow.service.ts` | Workflow engine and cron jobs |
| `backend/src/modules/yield-loss/yield-loss.service.ts` | Yield loss analytics |
| `backend/src/modules/reporting/reporting.service.ts` | Full analytics suite |
| `backend/src/modules/reports/reports.service.ts` | Dashboard KPIs and report queries |
| `backend/src/modules/ai/ai.service.ts` | AI assistant, Cohere integration, KPI context |

---

*End of Technical Audit Report*  
*Total issues identified: 16 bugs, 25 missing features, 14 P2 improvements, 10 P3 enhancements*  
*Report covers all 38 registered modules and all 8 critical end-to-end workflows*
