# ☕ Coffee Roasting ERP — Backend

Production-ready NestJS backend for the Coffee Roasting ERP system.

## 🚀 Quick Start

### 1. Prerequisites
- Node.js v22+ (available at `/home/abdulkerim/Downloads/node-v22.12.0-linux-x64/bin/node`)
- Supabase account with project created

### 2. Set up PATH (every time you open terminal)
```bash
export PATH="/home/abdulkerim/Downloads/node-v22.12.0-linux-x64/bin:$PATH"
```

### 3. Get your Supabase URLs
Go to your Supabase dashboard → Project Settings → Database → Connection String

You need:
- **Transaction pooler URL** (port 6543) → paste as `DATABASE_URL`
- **Session mode URL** (port 5432) → paste as `DIRECT_URL`

Your Supabase project: `chemonqcqbjffxopqlvx`

Update the `.env` file with the correct URLs from the dashboard.

### 4. Push database schema
```bash
cd /home/abdulkerim/Downloads/coffee-erp/backend
npx prisma db push
```

### 5. Seed the database
```bash
npx ts-node prisma/seed.ts
```

Default login after seeding:
- **Email:** admin@coffeeerp.com
- **Password:** Admin@123456

### 6. Start development server
```bash
npm run start:dev
```

API running at: http://localhost:3000/api/v1  
Swagger docs at: http://localhost:3000/api/docs

---

## 📁 Project Structure

```
src/
├── main.ts                    # App bootstrap (security, CORS, Swagger)
├── app.module.ts              # Root module
├── prisma/                    # Database service
├── common/
│   ├── decorators/            # @CurrentUser, @Roles
│   ├── guards/                # JwtAuthGuard, RolesGuard
│   ├── filters/               # HttpExceptionFilter
│   ├── interceptors/          # ResponseInterceptor
│   └── dto/                   # PaginationDto
└── modules/
    ├── auth/                  # ✅ Login, logout, JWT, refresh
    ├── users/                 # ✅ Employees CRUD
    ├── suppliers/             # ✅ Supplier management
    ├── procurement/           # ✅ Purchase requests & orders
    ├── receiving/             # ✅ GRN + auto inventory lot
    ├── quality/               # ✅ Inspection + SCA Cupping
    ├── customers/             # ✅ Customer CRUD + branches
    ├── orders/                # ✅ Full order lifecycle
    ├── payments/              # ✅ AR + aging report
    ├── expenses/              # ✅ Expense claims workflow
    ├── approvals/             # ✅ Central approval queue
    ├── notifications/         # ✅ In-app notifications
    ├── reports/               # ✅ Dashboard KPIs + reports
    ├── processing/            # 🔨 Processing batches (stub)
    ├── machines/              # 🔨 Machine maintenance (stub)
    ├── inventory/             # 🔨 Inventory lots (stub)
    ├── roasting/              # 🔨 Roasting jobs (stub)
    ├── packaging/             # 🔨 Packing jobs (stub)
    ├── banking/               # 🔨 Bank accounts (stub)
    ├── delivery/              # 🔨 Delivery tracking (stub)
    ├── payroll/               # 🔨 Payroll run (stub)
    ├── hr/                    # 🔨 Attendance + leave (stub)
    ├── audit/                 # 🔨 Audit logs (stub)
    └── ai/                    # 🔨 AI assistant (stub)
```

## 🔑 API Endpoints (Completed)

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/v1/auth/login | Login + get JWT |
| POST | /api/v1/auth/logout | Logout + revoke session |
| POST | /api/v1/auth/refresh | Refresh access token |
| GET  | /api/v1/auth/me | Get current user |
| POST | /api/v1/auth/change-password | Change password |

### Users
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/v1/users | Create employee |
| GET  | /api/v1/users | List employees |
| GET  | /api/v1/users/:id | Get employee |
| PUT  | /api/v1/users/:id | Update employee |
| POST | /api/v1/users/:id/reset-password | Reset password |
| PUT  | /api/v1/users/:id/deactivate | Deactivate |

### Suppliers
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/v1/suppliers | Register supplier |
| GET  | /api/v1/suppliers | List suppliers |
| GET  | /api/v1/suppliers/:id | Supplier detail |
| PUT  | /api/v1/suppliers/:id | Update supplier |
| GET  | /api/v1/suppliers/:id/performance | Performance card |

### Procurement
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/v1/procurement/requests | Create PR |
| GET  | /api/v1/procurement/requests | List PRs |
| PUT  | /api/v1/procurement/requests/:id/approve | Approve PR |
| PUT  | /api/v1/procurement/requests/:id/reject | Reject PR |
| POST | /api/v1/procurement/requests/:id/create-order | PR → PO |
| GET  | /api/v1/procurement/orders | List POs |

### Orders
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/v1/orders | Create order |
| GET  | /api/v1/orders | List orders (role-filtered) |
| GET  | /api/v1/orders/:id | Order detail |
| GET  | /api/v1/orders/:id/feasibility | Stock check |
| PUT  | /api/v1/orders/:id/confirm | Confirm order |
| PUT  | /api/v1/orders/:id/mark-producing | In production |
| PUT  | /api/v1/orders/:id/mark-packed | Packed |
| PUT  | /api/v1/orders/:id/cancel | Cancel |

### Reports / Dashboard
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/v1/reports/dashboard | All KPIs |
| GET | /api/v1/reports/sales | Sales report |
| GET | /api/v1/reports/inventory | Inventory report |
| GET | /api/v1/reports/revenue-trend | 12-month trend |

---

## 🔐 User Roles
| Role | Access Level |
|------|-------------|
| GENERAL_MANAGER | Full access to all modules |
| OPERATIONS_MANAGER | Operations, production, procurement |
| SALES_REP | Customers and their orders only |
| INVENTORY_MANAGER | Receiving, inventory, warehouses |
| HEAD_ROASTER | Roasting jobs and batches |
| STORE_KEEPER | Packaging and packing materials |
| ACCOUNTANT | Finance, payments, payroll |
| HR_MANAGER | Employees, attendance, leave |
| QUALITY_INSPECTOR | Inspections, cupping sessions |
| DELIVERY_DRIVER | Their deliveries only |

---

## 🗄️ Database
- 35 tables in PostgreSQL (Supabase)
- UUID primary keys
- Soft deletes on key entities
- Full audit trail on all mutations

## 📡 Response Format
```json
{
  "success": true,
  "data": {},
  "message": "Operation successful",
  "meta": { "total": 0, "page": 1, "limit": 20, "totalPages": 1 },
  "timestamp": "2026-11-11T18:00:00.000Z"
}
```

## ⚠️ Note on Supabase Connection
The direct connection (port 5432) may be firewalled. Use the **Transaction Pooler** URL from your Supabase dashboard.
Go to: **Supabase Dashboard → Project Settings → Database → Connection Pooling → Transaction Mode**
Copy that URL and paste it into `.env` as `DATABASE_URL`.
