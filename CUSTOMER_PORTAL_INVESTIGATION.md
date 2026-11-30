# Flavor ERP — Customer Ordering Portal
## Comprehensive Architecture Investigation Report

**Date:** January 2026  
**System:** Flavor ERP v3.0  
**Investigation Scope:** Customer ordering portal feasibility and integration architecture

---

## EXECUTIVE SUMMARY

After comprehensive investigation of the Flavor ERP codebase, I have determined that **the system is NOT currently ready to support a secure customer ordering portal** without significant architectural additions and security hardening. While the foundation exists, critical gaps in authentication, authorization, and customer-specific features must be addressed first.

**Key Findings:**
- ✅ **Customer data model is production-grade** with proper fields for B2B operations
- ❌ **No customer login capability exists** - customers cannot authenticate
- ❌ **No CUSTOMER role in UserRole enum** - only internal staff + SUPPLIER roles exist
- ✅ **Sales/order architecture is excellent** and fully reusable
- ⚠️ **Security risk: Current auth allows suppliers only** - extending to customers requires careful isolation
- ⚠️ **No product catalog API** - must be built from inventory + pricing data
- ⚠️ **No customer-specific pricing** - all pricing is order-time manual entry

---

## A. EXISTING CUSTOMER SYSTEM

### Database Schema: Customer Model

**Location:** `backend/prisma/schema.prisma` - `Customer` model

```prisma
model Customer {
  id                   String               @id @default(uuid())
  customerId           String               @unique        // Auto-generated: CUST-001, CUST-002
  name                 String
  businessType         String?               // CAFE, HOTEL, RESTAURANT, COFFEE_SHOP, etc.
  email                String?               // ⚠️ NOT unique, NOT mandatory
  phone                String                // Mandatory
  address              String?
  city                 String?
  tinNumber            String?               // Tax ID
  creditLimit          Float                 @default(0)
  paymentTermsDays     Int                   @default(30)  // NET_30, NET_60, etc.
  contactPerson        String?
  creditStatus         String                @default("GOOD_STANDING")
  isActive             Boolean               @default(true)
  notes                String?
  createdAt            DateTime              @default(now())
  updatedAt            DateTime              @updatedAt
  
  // Relations
  customer_branches    CustomerBranch[]      // Multi-location support
  customer_receivables CustomerReceivable[]  // Invoices
  customer_sales_reps  CustomerSalesRep[]    // Assigned sales reps
  orders               Order[]
  payment_transactions PaymentTransaction[]
}
```

### What EXISTS:

1. **Comprehensive B2B Customer Data:**
   - Business identification (name, TIN, business type)
   - Credit management (limit, terms, status)
   - Multi-branch support (`CustomerBranch` model)
   - Contact information
   - Active/inactive status
   - Sales rep assignments

2. **Customer Management Service:**
   - **File:** `backend/src/modules/customers/customers.service.ts`
   - Create customer with collision-free `customerId` generation
   - Update customer details
   - View customer details with branches, sales reps, receivables, orders
   - Duplicate prevention (phone, name, TIN)
   - Add branches
   - Assign sales reps
   - Get customer order history
   - Get receivables/credit status

3. **Customer Management API:**
   - **File:** `backend/src/modules/customers/customers.controller.ts`
   - `POST /api/v1/customers` - Create customer (Manager/Sales Rep only)
   - `GET /api/v1/customers` - List customers
   - `GET /api/v1/customers/:id` - Get customer details
   - `PUT /api/v1/customers/:id` - Update customer
   - `POST /api/v1/customers/:id/branches` - Add branch
   - `POST /api/v1/customers/:id/assign-sales-rep` - Assign sales rep
   - `GET /api/v1/customers/:id/receivables` - Get invoices
   - `GET /api/v1/customers/:id/orders` - Get order history

4. **Customer UI (Internal ERP):**
   - **File:** `frontend/src/pages/CustomersPage.tsx`
   - List/search customers
   - Create customer with business details
   - Edit customer
   - View order history
   - Responsive table design
   - Business type filtering

### What is MISSING:

1. **❌ No User Account Linkage:**
   - Customer model has NO `userId` field
   - Customers cannot log in
   - No authentication mechanism for customers

2. **❌ No CUSTOMER Role:**
   - `UserRole` enum contains:
     - `GENERAL_MANAGER`, `OPERATIONS_MANAGER`, `SALES_REP`
     - `INVENTORY_MANAGER`, `HEAD_ROASTER`, `STORE_KEEPER`
     - `ACCOUNTANT`, `HR_MANAGER`, `QUALITY_INSPECTOR`
     - `DELIVERY_DRIVER`, `SUPPLIER`
   - **Missing:** `CUSTOMER` role

3. **❌ Email Not Unique:**
   - Customer email is optional and NOT unique
   - Cannot be used as login identifier without schema change

4. **❌ No Customer Portal Pages:**
   - Only internal ERP pages exist
   - No customer-facing UI

5. **❌ No Account Provisioning Workflow:**
   - No invitation system
   - No registration flow
   - No password setup for customers

---

## B. CUSTOMER AUTHENTICATION

### Current Authentication Architecture

**Files:**
- `backend/src/modules/auth/auth.service.ts` - Login/logout/token management
- `backend/src/common/guards/jwt-auth.guard.ts` - JWT validation
- `backend/src/common/guards/roles.guard.ts` - Role-based authorization

### How Current Authentication Works:

1. **Login Flow:**
   ```typescript
   POST /api/v1/auth/login
   Body: { identifier: "email or employeeId", password: "..." }
   ```
   - Finds user by `email` OR `employeeId`
   - Validates password with bcrypt
   - Checks account status (ACTIVE/INACTIVE/SUSPENDED)
   - Implements account lockout (5 failed attempts → 30 min lock)
   - Generates JWT access token (7 days)
   - Generates refresh token (7 days)
   - Stores session in `sessions` table with hashed refresh token
   - Creates audit log entry

2. **User Model Requirements:**
   - `employeeId` - unique, used as username
   - `email` - unique, can login with email
   - `passwordHash` - bcrypt hashed
   - `role` - UserRole enum
   - `status` - ACTIVE/INACTIVE/SUSPENDED
   - `failedLoginAttempts` - lockout tracking
   - `lockedUntil` - auto-unlock timestamp

3. **JWT Token Payload:**
   ```typescript
   { sub: userId, role: userRole }
   ```

4. **Authorization Guards:**
   - `@UseGuards(JwtAuthGuard)` - Validates JWT token
   - `@UseGuards(RolesGuard)` - Checks user role
   - `@Roles(UserRole.GENERAL_MANAGER, UserRole.SALES_REP)` - Restrict endpoints

### What EXISTS for Authentication:

✅ **Production-grade authentication infrastructure:**
- Secure password hashing (bcrypt)
- JWT token generation and validation
- Refresh token mechanism
- Session management
- Account lockout protection
- Audit logging
- Role-based access control (RBAC)

### What is MISSING for Customer Portal:

1. **❌ No Customer-User Linking:**
   - User model has NO `customerId` field
   - Customer model has NO `userId` field
   - Cannot associate customer business entity with login account

2. **❌ No CUSTOMER Role:**
   - Cannot assign customers to User records
   - Role guards would reject customer logins

3. **❌ No Customer Account Creation Workflow:**
   - No API to create user account for existing customer
   - No invitation/activation flow
   - No password setup for customers

4. **❌ No Customer-Specific Authorization:**
   - No guards to restrict customers to their own data
   - Current guards only check role, not customer ownership

5. **❌ Supplier Portal Shows the Gap:**
   - `SUPPLIER` role EXISTS in UserRole enum
   - Supplier model HAS `userId` field (relation: `supplier.userId → user.id`)
   - Suppliers CAN log in and see ONLY their data
   - **This architecture pattern should be replicated for customers**

---

## C. EXISTING SALES ARCHITECTURE

### Order Lifecycle Flow (FULLY IMPLEMENTED)

**Files:**
- `backend/src/modules/orders/orders.service.ts` - Complete order business logic
- `backend/src/modules/orders/orders.controller.ts` - Order API
- `frontend/src/pages/OrdersPage.tsx` - Internal order management UI

### Complete Order Workflow:

```
1. DRAFT → Sales rep creates order with product lines
   ↓
2. PENDING_APPROVAL → Sales rep submits for manager approval
   ↓
3. APPROVED → Manager approves order
   ↓  (Auto-reserve inventory if requested)
   ↓
4. CONFIRMED/RESERVED → Inventory atomically reserved via FIFO
   ↓
5. IN_PRODUCTION → Roasting/grinding/packaging jobs created
   ↓
6. PACKED → Finished goods ready
   ↓
7. OUT_FOR_DELIVERY → Delivery driver assigned
   ↓
8. DELIVERED → Customer receives order
   ↓  (Customer receivable/invoice automatically created)
   ↓
9. PAID → Payment received and allocated
```

### Order Model Structure:

```prisma
model Order {
  id                   String       @id @default(uuid())
  orderNo              String       @unique  // ORD-2026-0001
  customerId           String       // Required
  branchId             String?      // Optional customer branch
  createdById          String       // Sales rep who created
  confirmedById        String?      // Who confirmed
  approvedById         String?      // Manager who approved
  rejectedById         String?      // Manager who rejected
  status               OrderStatus  @default(DRAFT)
  
  // Financial
  subtotal             Float        @default(0)
  taxAmount            Float        @default(0)  // 15% VAT
  totalAmount          Float        @default(0)
  currency             String       @default("ETB")
  paymentTerms         String?      @default("NET_30")
  
  // Delivery
  deliveryDate         DateTime?
  deliveryAddress      String?
  customerInstructions String?
  
  // Workflow
  confirmedAt          DateTime?
  approvedAt           DateTime?
  rejectedAt           DateTime?
  rejectionReason      String?
  cancellationReason   String?
  cancelledAt          DateTime?
  
  // Relations
  customers            Customer
  order_line_items     OrderLineItem[]  // Product lines
  inventory_reservations InventoryReservation[]
  delivery_records     DeliveryRecord?
  customer_receivables CustomerReceivable?  // Invoice
  roasting_jobs        RoastingJob[]
  packing_jobs         PackingJob[]
}
```

### Order Line Item (Product Selection):

```prisma
model OrderLineItem {
  id                   String     @id @default(uuid())
  orderId              String
  originId             String      // Coffee origin (Yirgacheffe, Sidama, etc.)
  roastLevel           RoastLevel  // LIGHT, MEDIUM, MEDIUM_DARK, DARK
  packageSizeId        String      // 250g, 500g, 1kg, 5kg, etc.
  productForm          String?     @default("WHOLE_BEAN")  // or "GROUND"
  packagingMaterialId  String?     // Kraft bag, valve bag, etc.
  quantity             Int         // Number of packages
  weightKg             Float       // Total weight
  unitPrice            Float       // Price per package
  lineTotal            Float       // quantity × unitPrice
  
  // Relations
  orders               Order
  coffee_origins       CoffeeOrigin
  package_sizes        PackageSize
  packing_materials    PackingMaterial?
}
```

### Key Order Service Capabilities:

1. **Order Creation (`create`):**
   - ✅ Validates customer exists and is active
   - ✅ Validates all product references (origin, package size, materials)
   - ✅ Server-side price validation (no client manipulation)
   - ✅ Automatic tax calculation (15% VAT)
   - ✅ Automatic total calculation
   - ✅ Collision-free order number generation (`ORD-YYYY-XXXX`)
   - ✅ Can create as DRAFT or submit directly for approval
   - ✅ Notifies managers when submitted for approval

2. **Order Approval (`approve`):**
   - ✅ Manager-only operation (role guard)
   - ✅ Atomic inventory reservation in transaction
   - ✅ FIFO inventory allocation
   - ✅ Updates order to CONFIRMED status when inventory reserved
   - ✅ Prevents approval of non-PENDING orders

3. **Order Rejection (`reject`):**
   - ✅ Requires mandatory rejection reason (min 5 chars)
   - ✅ Updates status to REJECTED
   - ✅ Notifies order creator

4. **Inventory Reservation:**
   - ✅ Atomic FIFO reservation from finished goods (`type: 'PACKED'`)
   - ✅ Matches exact product criteria (origin, roast, size, form, material)
   - ✅ Updates `availableWeightKg` and `reservedWeightKg`
   - ✅ Creates `InventoryReservation` records
   - ✅ Prevents double-reservation with optimistic locking

5. **Feasibility Check:**
   - ✅ `checkFeasibility(orderId)` - Analyzes stock availability
   - ✅ Per-line-item shortage detection
   - ✅ Returns: FULLY_AVAILABLE, PARTIALLY_AVAILABLE, OUT_OF_STOCK

6. **Finished Goods Availability Query:**
   - ✅ `getFinishedGoodsAvailability(query)` - Search packed inventory
   - ✅ Filters by: productForm, origin, roastLevel, packageSize, material
   - ✅ Returns matching lots with availability
   - ✅ FIFO ordering (oldest first)

### Order API Endpoints:

```typescript
POST   /api/v1/orders                    // Create order
GET    /api/v1/orders                    // List orders (role-based filtering)
GET    /api/v1/orders/:id                // Get order details
GET    /api/v1/orders/:id/feasibility    // Check stock availability
GET    /api/v1/orders/finished-goods-availability  // Query inventory
PUT    /api/v1/orders/:id/submit         // Submit for approval
PUT    /api/v1/orders/:id/approve        // Manager approval + reserve
PUT    /api/v1/orders/:id/reject         // Manager rejection
PUT    /api/v1/orders/:id/cancel         // Cancel order
GET    /api/v1/orders/stats               // Sales KPIs
```

### Authorization Pattern:

- **Sales Rep:**
  - Can create orders for ANY customer
  - Can view orders they created OR for customers assigned to them
  - Cannot approve own orders

- **Manager:**
  - Can view ALL orders
  - Can approve/reject any PENDING order
  - Can cancel orders

### What is EXCELLENT:

✅ **Production-grade order management:**
- Complete workflow from draft to delivery
- Server-side validation and calculations (tamper-proof)
- Atomic inventory operations
- Manager approval required (no self-approval)
- Collision-free order numbering
- Comprehensive audit trail
- Financial integration (receivables auto-created on delivery)

### What is REUSABLE for Customer Portal:

✅ **100% of order creation logic:**
- Order creation API can be reused directly
- Product validation logic is authoritative
- Price calculation is server-side
- Inventory reservation is atomic

✅ **100% of order query logic:**
- Order history API exists
- Order detail API exists
- Just need to add customer isolation filter

✅ **Workflow remains unchanged:**
- Customers submit → Manager approves → Inventory reserved → Fulfillment
- No parallel order system needed

### What Must Be ADDED:

1. **Customer-Scoped Authorization:**
   - New guard: `@CustomerOwnership()` to restrict orders to logged-in customer
   - Customers can only see their own orders
   - Customers cannot see other customers' data

2. **Customer-Friendly Order Creation:**
   - Simplified API endpoint: `POST /api/v1/customer-portal/orders`
   - Pre-fills `customerId` from authenticated user
   - Removes `createdById` (uses customer's userId)
   - Auto-submits for approval (no DRAFT state for customers)

3. **Product Catalog API:**
   - New endpoint: `GET /api/v1/customer-portal/catalog`
   - Returns available products (origin × roast × size combinations)
   - Includes pricing, availability, descriptions
   - Built from `InventoryLot` (type: 'PACKED') + `PriceConfiguration`

---

## D. REUSABLE COMPONENTS

### Backend Services (FULLY REUSABLE):

| Service | File | Reusability | Notes |
|---------|------|-------------|-------|
| **CustomersService** | `customers.service.ts` | ✅ 100% | Customer CRUD, branches, receivables |
| **OrdersService** | `orders.service.ts` | ✅ 95% | Add customer-scoped methods |
| **AuthService** | `auth.service.ts` | ✅ 90% | Add customer account creation |
| **InventoryService** | `inventory.service.ts` | ✅ 100% | Finished goods queries |

### Backend Guards (PARTIALLY REUSABLE):

| Guard | File | Reusability | Needed Changes |
|-------|------|-------------|----------------|
| **JwtAuthGuard** | `jwt-auth.guard.ts` | ✅ 100% | No changes needed |
| **RolesGuard** | `roles.guard.ts` | ⚠️ 50% | Must handle CUSTOMER role |
| **CustomerOwnership** | ❌ Not exists | 0% | Must be created |

### Frontend Components (NOT REUSABLE):

| Component | Reason |
|-----------|--------|
| **CustomersPage** | Internal ERP UI - wrong UX for customers |
| **OrdersPage** | Internal management UI - not customer-facing |
| **Layout** | ERP navigation - not suitable for customers |

### Database Models (FULLY REUSABLE):

✅ **Customer** - Production-ready  
✅ **Order** - Complete and correct  
✅ **OrderLineItem** - Perfect structure  
✅ **InventoryLot** - Finished goods tracking  
✅ **CustomerReceivable** - Invoice/payment  
✅ **CoffeeOrigin** - Product catalog base  
✅ **PackageSize** - Product variants  
✅ **PackingMaterial** - Product options  

---

## E. MISSING CAPABILITIES

### Critical Gaps (MUST FIX):

1. **❌ Customer Authentication System:**
   - **What's needed:**
     - Add `userId` field to `Customer` model (nullable, unique)
     - Add `CUSTOMER` to `UserRole` enum
     - Create API: `POST /api/v1/admin/customers/:id/create-account`
     - Customer account creation flow:
       1. Manager creates customer business record
       2. Manager triggers account creation
       3. System creates User with CUSTOMER role
       4. System links `customer.userId → user.id`
       5. System sends invitation email with password setup link
   - **Migration required:** YES - schema change

2. **❌ Customer Authorization Guards:**
   - **What's needed:**
     - `@CustomerOwnership()` decorator
     - `CustomerOwnershipGuard` - validates `req.user.customerId === resource.customerId`
     - Apply to all customer portal endpoints
   - **Implementation:** New guard class

3. **❌ Product Catalog API:**
   - **What's needed:**
     - `GET /api/v1/customer-portal/catalog` - Browse products
     - Query finished goods inventory (type: 'PACKED', isActive: true, available > 0)
     - Join with PriceConfiguration for pricing
     - Group by: origin × roastLevel × packageSize × productForm
     - Return: product details, price, availability
   - **Implementation:** New controller + service method

4. **❌ Customer-Scoped Order APIs:**
   - **What's needed:**
     - `POST /api/v1/customer-portal/orders` - Customer order creation
     - `GET /api/v1/customer-portal/orders` - Customer's orders only
     - `GET /api/v1/customer-portal/orders/:id` - Order detail (ownership check)
     - Auto-inject `customerId` from authenticated user
     - Auto-submit for approval (no DRAFT state)
   - **Implementation:** New controller, reuse OrdersService

5. **❌ Customer Portal Frontend:**
   - **What's needed:**
     - Dedicated customer portal app or route segment
     - Login page (can reuse existing)
     - Customer dashboard
     - Product catalog with cart
     - Checkout flow
     - Order history
     - Order tracking
   - **Implementation:** New React components

### Medium Priority Gaps:

6. **⚠️ Customer-Specific Pricing:**
   - **Current:** `PriceConfiguration` table exists but NOT linked to customers
   - **Needed:** Customer-tier pricing or customer-specific price overrides
   - **Options:**
     - Add `customerId` to `PriceConfiguration` (optional)
     - Add `CustomerPricing` junction table
     - Use customer `creditStatus` or tier for pricing logic

7. **⚠️ Email Verification:**
   - **Current:** Customer email is optional and not verified
   - **Needed:** Mandatory unique email for login accounts
   - **Impact:** Schema change + validation

8. **⚠️ Password Reset for Customers:**
   - **Current:** Password reset exists but internal-only
   - **Needed:** Customer-accessible forgot-password flow

9. **⚠️ Account Activation/Deactivation:**
   - **Current:** Customer has `isActive` flag
   - **Needed:** Sync with User `status` (ACTIVE/SUSPENDED)

---

## F. SECURITY RISKS

### Critical Security Concerns:

1. **🚨 Customer Data Leakage Risk:**
   - **Threat:** Customer A could access Customer B's orders/data
   - **Why:** No customer ownership validation on existing order APIs
   - **Mitigation:**
     - Create separate customer portal controllers
     - Apply `@CustomerOwnership()` guard to all endpoints
     - Filter all queries by `req.user.customerId`
     - Never trust client-provided `customerId`

2. **🚨 Price Manipulation Risk:**
   - **Threat:** Customer could modify prices in order creation request
   - **Current State:** ✅ PROTECTED - server validates prices
   - **Recommendation:** Maintain server-side price lookup, never accept client prices

3. **🚨 Inventory Bypass Risk:**
   - **Threat:** Customer orders products that don't exist or are out of stock
   - **Current State:** ✅ PROTECTED - server validates inventory
   - **Recommendation:** Use `getFinishedGoodsAvailability()` before allowing order submission

4. **🚨 Manager Approval Bypass Risk:**
   - **Threat:** Customer tries to auto-approve their own orders
   - **Current State:** ✅ PROTECTED - approval requires Manager role
   - **Recommendation:** Customer portal must NOT have approval endpoints

5. **🚨 Role Escalation Risk:**
   - **Threat:** Customer account tries to access internal ERP functions
   - **Current State:** ⚠️ AT RISK - no CUSTOMER role segregation yet
   - **Mitigation:**
     - Add CUSTOMER to UserRole enum
     - Create separate customer portal routes (`/api/v1/customer-portal/*`)
     - Apply `@Roles(UserRole.CUSTOMER)` to customer endpoints
     - Apply `@Roles(UserRole.GENERAL_MANAGER, ...)` to internal endpoints
     - Never mix customer and internal routes

6. **🚨 Session Hijacking Risk:**
   - **Current State:** ✅ JWT tokens are secure (bcrypt hashed refresh tokens)
   - **Recommendation:** 
     - Shorter token expiry for customers (1 hour vs 7 days for staff)
     - IP address validation on session
     - Device fingerprinting

7. **🚨 Supplier vs Customer Confusion:**
   - **Threat:** Supplier portal pattern could allow cross-contamination
   - **Current:** Suppliers have dedicated portal (`SupplierPortalPage.tsx`)
   - **Recommendation:** 
     - Keep customer and supplier portals completely separate
     - Different route prefixes: `/customer-portal/*` vs `/supplier-portal/*`
     - Clear role segregation

### Security Best Practices Required:

✅ **Input Validation:**
- All customer inputs must be validated server-side
- Use DTOs with class-validator
- Sanitize all text fields

✅ **Rate Limiting:**
- Apply `@Throttle()` guard to customer portal endpoints
- Stricter limits than internal ERP (e.g., 10 orders/hour vs unlimited for staff)

✅ **Audit Logging:**
- Log all customer actions (order creation, login, etc.)
- Existing `AuditLog` model is perfect

✅ **CORS Configuration:**
- If customer portal is separate domain, configure CORS carefully
- Never allow `*` origin in production

✅ **Data Encryption:**
- Existing encryption service can be used
- Consider encrypting sensitive customer data at rest

---

## G. RECOMMENDED ARCHITECTURE

### Architecture Pattern: **Dedicated Customer Portal Module**

```
backend/src/modules/
├── customer-portal/           # NEW MODULE
│   ├── customer-portal.module.ts
│   ├── customer-portal.controller.ts
│   ├── customer-portal.service.ts
│   ├── guards/
│   │   └── customer-ownership.guard.ts
│   └── dto/
│       ├── customer-order.dto.ts
│       └── catalog-query.dto.ts
├── customers/                 # EXISTING - keep as-is
├── orders/                    # EXISTING - reuse service
└── auth/                      # EXISTING - extend for customers
```

### Database Schema Changes:

```prisma
// 1. Add CUSTOMER to UserRole enum
enum UserRole {
  GENERAL_MANAGER
  OPERATIONS_MANAGER
  SALES_REP
  INVENTORY_MANAGER
  HEAD_ROASTER
  STORE_KEEPER
  ACCOUNTANT
  HR_MANAGER
  QUALITY_INSPECTOR
  DELIVERY_DRIVER
  SUPPLIER
  CUSTOMER              // NEW
}

// 2. Link Customer to User
model Customer {
  // ... existing fields ...
  userId     String?  @unique   // NEW - link to User account
  user       User?    @relation("CustomerUser", fields: [userId], references: [id])
}

// 3. Update User model
model User {
  // ... existing fields ...
  customer   Customer?  @relation("CustomerUser")  // NEW
}

// 4. Make email unique and mandatory for customers
// (Handled in application logic - require email when creating customer account)
```

### API Architecture:

```typescript
// Customer Portal APIs (Separate Controller)
POST   /api/v1/customer-portal/register       // Self-registration (optional)
POST   /api/v1/customer-portal/orders         // Create order (auto-inject customerId)
GET    /api/v1/customer-portal/orders         // List my orders
GET    /api/v1/customer-portal/orders/:id     // Get my order detail
GET    /api/v1/customer-portal/catalog        // Browse products
GET    /api/v1/customer-portal/profile        // My customer info
PUT    /api/v1/customer-portal/profile        // Update contact info (limited)

// Admin APIs (For customer account provisioning)
POST   /api/v1/admin/customers/:id/create-account     // Create login for customer
POST   /api/v1/admin/customers/:id/suspend-account    // Suspend login
POST   /api/v1/admin/customers/:id/activate-account   // Reactivate
POST   /api/v1/admin/customers/:id/reset-password     // Admin password reset
```

### Authorization Pattern:

```typescript
// Customer Portal Controller
@Controller({ path: 'customer-portal', version: '1' })
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.CUSTOMER)  // Only customers can access
export class CustomerPortalController {
  
  @Post('orders')
  async createOrder(
    @Body() dto: CustomerOrderDto,
    @CurrentUser() user: { id: string; customerId: string }  // Auto-injected
  ) {
    // Auto-inject customerId from authenticated user
    const order = await this.ordersService.create({
      ...dto,
      customerId: user.customerId,  // Server-controlled
      createdById: user.id,
      submitForApproval: true,  // Always submit for manager approval
    });
    return order;
  }
  
  @Get('orders')
  @UseGuards(CustomerOwnershipGuard)  // Ensures customer only sees their data
  async getMyOrders(@CurrentUser('customerId') customerId: string) {
    return this.ordersService.findAll({ customerId }, customerId, UserRole.CUSTOMER);
  }
}
```

### Frontend Architecture:

**Option 1: Separate Customer Portal App** (Recommended)
```
frontend-customer/        # New React app for customers
├── src/
│   ├── pages/
│   │   ├── LoginPage.tsx
│   │   ├── DashboardPage.tsx
│   │   ├── CatalogPage.tsx
│   │   ├── CartPage.tsx
│   │   ├── CheckoutPage.tsx
│   │   ├── OrderHistoryPage.tsx
│   │   └── OrderDetailPage.tsx
│   ├── components/
│   │   ├── ProductCard.tsx
│   │   ├── CartDrawer.tsx
│   │   └── OrderSummary.tsx
│   └── lib/
│       └── api.ts  // Points to /api/v1/customer-portal/*
```

**Option 2: Shared App with Route Segregation**
```
frontend/src/
├── pages/
│   ├── customer/         # NEW - Customer portal pages
│   │   ├── Dashboard.tsx
│   │   ├── Catalog.tsx
│   │   ├── Cart.tsx
│   │   └── Orders.tsx
│   ├── CustomersPage.tsx  # EXISTING - Internal ERP
│   └── OrdersPage.tsx     # EXISTING - Internal ERP
└── App.tsx  // Route based on user.role
```

### Recommended: **Option 1 - Separate App**

**Why:**
- Clear security boundary
- Different branding/theme
- Independent deployment
- No risk of internal ERP leakage
- Better performance (smaller bundle)
- Easier to maintain

---

## H. RECOMMENDED USER EXPERIENCE

### Customer Portal Pages:

#### 1. **Login Page**
- Email + password
- "Forgot password" link
- Professional coffee branding
- Welcome message for B2B customers

#### 2. **Dashboard**
```
┌─────────────────────────────────────────────┐
│ Welcome back, [Business Name]              │
├─────────────────────────────────────────────┤
│ Quick Stats                                │
│ ┌──────────┐ ┌──────────┐ ┌──────────┐    │
│ │ 3 Orders │ │ 2 Pending│ │ 1 Shipped│    │
│ │ This     │ │ Approval │ │ Today    │    │
│ │ Month    │ │          │ │          │    │
│ └──────────┘ └──────────┘ └──────────┘    │
├─────────────────────────────────────────────┤
│ Recent Orders                               │
│ ORD-2026-0045  PENDING_APPROVAL  ETB 15,000│
│ ORD-2026-0042  DELIVERED         ETB 22,500│
│ ORD-2026-0038  OUT_FOR_DELIVERY  ETB 18,000│
├─────────────────────────────────────────────┤
│ [ Place New Order ]                         │
└─────────────────────────────────────────────┘
```

#### 3. **Product Catalog**
```
┌─────────────────────────────────────────────┐
│ Coffee Catalog                              │
│                                             │
│ [ Search... ]  Filter: [All Origins ▼]     │
│                        [All Roasts ▼]       │
│                        [All Sizes ▼]        │
├─────────────────────────────────────────────┤
│ ┌───────────┐  ┌───────────┐  ┌───────────┐│
│ │ [Image]   │  │ [Image]   │  │ [Image]   ││
│ │ Yirgacheffe│  │ Sidama    │  │ Guji      ││
│ │ Medium    │  │ Dark      │  │ Light     ││
│ │ 1kg Bags  │  │ 1kg Bags  │  │ 500g Bags ││
│ │ ETB 450/kg│  │ ETB 420/kg│  │ ETB 480/kg││
│ │ ✓ In Stock│  │ ✓ In Stock│  │ Low Stock ││
│ │ [Add +]   │  │ [Add +]   │  │ [Add +]   ││
│ └───────────┘  └───────────┘  └───────────┘│
└─────────────────────────────────────────────┘
```

#### 4. **Cart / Checkout**
```
┌─────────────────────────────────────────────┐
│ Your Order                                  │
├─────────────────────────────────────────────┤
│ Yirgacheffe Medium Roast 1kg × 20 bags     │
│ ETB 450/bag                      ETB 9,000 │
│ [−] [+] [Remove]                            │
│                                             │
│ Sidama Dark Roast 1kg × 15 bags            │
│ ETB 420/bag                      ETB 6,300 │
│ [−] [+] [Remove]                            │
├─────────────────────────────────────────────┤
│ Subtotal:                       ETB 15,300 │
│ VAT (15%):                       ETB 2,295 │
│ Total:                          ETB 17,595 │
├─────────────────────────────────────────────┤
│ Delivery Details                            │
│ [ ] Main Branch - [Address]                │
│ [ ] Other Branch - [Select ▼]              │
│ [ ] Custom Address: [__________]           │
│                                             │
│ Preferred Delivery Date: [Date Picker]     │
│ Special Instructions: [_______________]    │
│                                             │
│ [ Submit Order for Approval ]              │
└─────────────────────────────────────────────┘
```

#### 5. **Order History**
```
┌─────────────────────────────────────────────┐
│ My Orders                                   │
│                                             │
│ [ All ▼] [Search...]                        │
├─────────────────────────────────────────────┤
│ ORD-2026-0045         Jan 20, 2026         │
│ Status: PENDING_APPROVAL                    │
│ Total: ETB 17,595                           │
│ [View Details]                              │
├─────────────────────────────────────────────┤
│ ORD-2026-0042         Jan 15, 2026         │
│ Status: DELIVERED ✓                         │
│ Total: ETB 22,500                           │
│ Delivered: Jan 18, 2026                     │
│ [View Details] [Reorder]                    │
└─────────────────────────────────────────────┘
```

#### 6. **Order Detail & Tracking**
```
┌─────────────────────────────────────────────┐
│ Order ORD-2026-0045                         │
│ Status: OUT FOR DELIVERY                    │
├─────────────────────────────────────────────┤
│ Timeline:                                   │
│ ✓ Submitted        Jan 20, 10:30 AM        │
│ ✓ Approved         Jan 20, 2:15 PM         │
│ ✓ In Production    Jan 21, 9:00 AM         │
│ ✓ Packed           Jan 22, 3:45 PM         │
│ ⟳ Out for Delivery Jan 23, 8:00 AM         │
│ ○ Delivered        (Estimated Today)       │
├─────────────────────────────────────────────┤
│ Items:                                      │
│ • Yirgacheffe Medium 1kg × 20   ETB 9,000  │
│ • Sidama Dark 1kg × 15          ETB 6,300  │
│                                             │
│ Subtotal:                       ETB 15,300 │
│ VAT (15%):                       ETB 2,295 │
│ Total:                          ETB 17,595 │
├─────────────────────────────────────────────┤
│ Delivery: Main Branch                       │
│ Expected: Today                             │
│ Driver: Yonas T.                            │
└─────────────────────────────────────────────┘
```

### Status Translation (Customer-Friendly):

| Internal Status | Customer Display | Description |
|----------------|------------------|-------------|
| `DRAFT` | ❌ Hidden | Not visible to customers |
| `PENDING_APPROVAL` | ⏳ Awaiting Approval | Your order is being reviewed |
| `APPROVED` | ✅ Approved | Order confirmed, preparing for production |
| `CONFIRMED` | ✅ Confirmed | Inventory reserved |
| `RESERVED` | ✅ Confirmed | Same as confirmed |
| `IN_PRODUCTION` | 🔥 In Production | Your coffee is being roasted |
| `PACKED` | 📦 Ready for Delivery | Order is packed and ready |
| `OUT_FOR_DELIVERY` | 🚚 Out for Delivery | On the way to you |
| `DELIVERED` | ✅ Delivered | Order completed |
| `REJECTED` | ❌ Declined | Order was declined (show reason) |
| `CANCELLED` | ❌ Cancelled | Order was cancelled |

---

## I. IMPLEMENTATION ROADMAP

### Phase 1: Foundation (Week 1-2) - **Authentication & Security**

**Goal:** Enable customers to log in securely

**Tasks:**
1. Database Migration:
   - Add `userId` field to `Customer` model (nullable, unique)
   - Add `CUSTOMER` to `UserRole` enum
   - Add `customerId` relation to `User` model
   - Run migration

2. Customer Account Creation API:
   - Create `POST /api/v1/admin/customers/:id/create-account`
   - Validate customer email (must be unique for accounts)
   - Create User with CUSTOMER role
   - Link customer.userId → user.id
   - Send invitation email (password setup link)

3. Customer Authorization Guard:
   - Create `CustomerOwnershipGuard`
   - Implements ownership validation
   - Checks `req.user.customerId === resource.customerId`

4. Update Auth Service:
   - Extend login to support CUSTOMER role
   - Add customer profile to JWT payload
   - Test customer login flow

**Deliverables:**
- ✅ Customers can be assigned login accounts
- ✅ Customers can log in with email + password
- ✅ Customer ownership guard working
- ✅ Manual account creation working (via admin API)

**Testing:**
- Create 3 test customers with accounts
- Verify customers can log in
- Verify JWT contains customerId
- Verify ownership guard blocks cross-customer access

---

### Phase 2: Product Catalog (Week 3) - **Browse Products**

**Goal:** Customers can browse available coffee products

**Tasks:**
1. Product Catalog Service:
   - Create `getCatalog()` method
   - Query `InventoryLot` where type='PACKED', isActive=true, available>0
   - Join with `CoffeeOrigin`, `PackageSize`, `PackingMaterial`
   - Join with `PriceConfiguration` for pricing
   - Group by: origin × roastLevel × packageSize × productForm
   - Calculate total available packages per product variant

2. Catalog API:
   - Create `GET /api/v1/customer-portal/catalog`
   - Support filters: origin, roastLevel, packageSize, productForm
   - Support search
   - Return: product details, price, availability, images (if exists)

3. Product Availability API:
   - Reuse existing `getFinishedGoodsAvailability()` from OrdersService
   - Expose via customer portal controller

**Deliverables:**
- ✅ Catalog API returns available products
- ✅ Pricing integrated from PriceConfiguration
- ✅ Real-time inventory availability
- ✅ Filter and search working

**Testing:**
- Verify only PACKED inventory appears
- Verify out-of-stock products excluded
- Test filters (origin, roast, size)
- Verify pricing matches PriceConfiguration

---

### Phase 3: Order Creation (Week 4) - **Place Orders**

**Goal:** Customers can create orders that enter the existing workflow

**Tasks:**
1. Customer Order DTO:
   - Create `CustomerOrderDto`
   - Simplified from internal `CreateOrderDto`
   - Remove fields: `createdById` (auto-injected), `submitForApproval` (always true)
   - Validate line items against catalog

2. Customer Order API:
   - Create `POST /api/v1/customer-portal/orders`
   - Apply `@Roles(UserRole.CUSTOMER)` guard
   - Auto-inject `customerId` from authenticated user
   - Auto-inject `createdById` from user.id
   - Force `submitForApproval: true`
   - Reuse `OrdersService.create()` - NO new business logic

3. Order History API:
   - Create `GET /api/v1/customer-portal/orders`
   - Apply `@CustomerOwnership()` guard
   - Filter by authenticated customer
   - Return order list with status translation

4. Order Detail API:
   - Create `GET /api/v1/customer-portal/orders/:id`
   - Apply `@CustomerOwnership()` guard
   - Validate order belongs to customer
   - Return full order details

**Deliverables:**
- ✅ Customers can create orders
- ✅ Orders automatically submit for manager approval
- ✅ Customers can view only their own orders
- ✅ Order detail includes tracking info

**Testing:**
- Create orders as different customers
- Verify customer A cannot see customer B's orders
- Verify orders appear in internal ERP for manager approval
- Verify manager can approve customer orders
- Verify inventory reservations work correctly

---

### Phase 4: Customer Portal UI (Week 5-6) - **User Experience**

**Goal:** Professional customer-facing interface

**Tasks:**
1. Create New React App:
   - `frontend-customer/` directory
   - Vite + React + TypeScript
   - Tailwind CSS for styling
   - React Router for navigation

2. Authentication:
   - Login page (reuse existing design)
   - Protected routes
   - Token management (reuse existing auth store pattern)
   - Auto-logout on token expiry

3. Dashboard Page:
   - Welcome message
   - Order statistics (pending, delivered, total)
   - Recent orders (last 5)
   - Quick action: "Place New Order"

4. Catalog Page:
   - Product grid with cards
   - Origin/roast/size filters
   - Search functionality
   - "Add to Cart" buttons
   - Real-time availability indicators

5. Cart & Checkout:
   - Cart drawer (slide-in from right)
   - Quantity adjustment
   - Remove items
   - Delivery details form
   - Order summary with totals
   - Submit order button

6. Order History:
   - List view with status badges
   - Filter by status
   - Search by order number
   - "View Details" links

7. Order Detail & Tracking:
   - Order summary
   - Timeline visualization
   - Customer-friendly status messages
   - Delivery information
   - "Reorder" button (if delivered)

**Deliverables:**
- ✅ Complete customer portal UI
- ✅ Responsive (desktop, tablet, mobile)
- ✅ Professional coffee branding
- ✅ Intuitive navigation
- ✅ Fast performance

**Design Requirements:**
- Premium coffee aesthetic (earth tones, coffee brown, cream)
- Clear typography (Nunito or Inter font)
- Product images (placeholder if not available)
- Loading states for async operations
- Error handling with user-friendly messages
- Toast notifications for actions

---

### Phase 5: Polish & Launch (Week 7) - **Production Ready**

**Goal:** Production-ready customer portal

**Tasks:**
1. Security Hardening:
   - Rate limiting on customer portal endpoints
   - CORS configuration
   - Input sanitization
   - SQL injection protection (Prisma handles this)
   - XSS protection

2. Email Notifications:
   - Order confirmation email
   - Order approved email
   - Order shipped email
   - Order delivered email
   - Delivery delay notification

3. Customer Profile Management:
   - View business information
   - Update contact person
   - Update delivery addresses
   - View credit status (read-only)

4. Admin Tools:
   - Batch customer account creation
   - Customer account suspension/reactivation
   - View customer login activity
   - Customer password reset (admin-initiated)

5. Documentation:
   - Customer portal user guide
   - API documentation for customer portal
   - Admin guide for account provisioning
   - Security audit report

6. Testing:
   - End-to-end testing (Cypress/Playwright)
   - Load testing (100 concurrent customers)
   - Security penetration testing
   - Cross-browser testing
   - Mobile responsiveness testing

**Deliverables:**
- ✅ Production-ready customer portal
- ✅ Comprehensive testing passed
- ✅ Security audit passed
- ✅ Documentation complete
- ✅ Ready for customer onboarding

---

## J. READINESS ASSESSMENT

### Overall System Readiness: **60%**

| Area | Readiness | Status |
|------|-----------|--------|
| **Customer Data Model** | 95% | ✅ Excellent - production-ready |
| **Customer Authentication** | 0% | ❌ Not implemented |
| **Customer Authorization** | 0% | ❌ Not implemented |
| **Sales/Order Architecture** | 100% | ✅ Perfect - fully reusable |
| **Product Catalog** | 30% | ⚠️ Data exists, API missing |
| **Inventory Integration** | 100% | ✅ Perfect - FIFO reservation working |
| **Approval Workflow** | 100% | ✅ Perfect - manager approval enforced |
| **Financial Integration** | 100% | ✅ Perfect - receivables auto-created |
| **Customer Portal UI** | 0% | ❌ Not implemented |
| **Security Controls** | 20% | ⚠️ Infrastructure exists, customer isolation missing |

### What is READY:

✅ **Excellent Foundation:**
- Customer database model is production-grade
- Sales/order architecture is complete and correct
- Inventory management is atomic and correct
- Manager approval workflow is enforced
- Financial integration is working
- Authentication infrastructure is secure

### What is NOT READY:

❌ **Critical Blockers:**
- Customers cannot log in (no authentication)
- No CUSTOMER role in system
- No customer-to-user account linking
- No customer authorization guards
- No product catalog API
- No customer portal UI

### Estimated Development Time:

| Phase | Duration | Effort |
|-------|----------|--------|
| Phase 1: Authentication & Security | 2 weeks | 80 hours |
| Phase 2: Product Catalog | 1 week | 40 hours |
| Phase 3: Order Creation APIs | 1 week | 40 hours |
| Phase 4: Customer Portal UI | 2 weeks | 80 hours |
| Phase 5: Polish & Launch | 1 week | 40 hours |
| **Total** | **7 weeks** | **280 hours** |

### Dependencies:

**MUST COMPLETE FIRST:**
1. ✅ Database cleanup (DONE)
2. ⏳ Schema migration (add userId to Customer, add CUSTOMER to UserRole)
3. ⏳ Customer account creation workflow

**CAN WORK IN PARALLEL:**
- Product catalog API (independent)
- Customer portal UI mockups (design phase)
- Documentation

**MUST COMPLETE LAST:**
- Security audit
- Load testing
- Production deployment

---

## CRITICAL DECISIONS REQUIRED

### Decision 1: Customer Account Creation Strategy

**Option A: Manager-Initiated Only (Recommended)**
- Manager creates customer business record
- Manager triggers account creation
- System sends invitation email
- Customer sets password via secure link

**Pros:**
- Full control over who gets access
- No spam/fake registrations
- Aligns with B2B model
- Maintains existing customer vetting process

**Cons:**
- Requires manual manager action
- Slower onboarding

**Option B: Self-Registration**
- Public registration form
- Customer enters business details
- Manager approves before account activation

**Pros:**
- Faster customer acquisition
- Less manager workload

**Cons:**
- Spam/fake registrations
- Quality control issues
- Security risk (need CAPTCHA, email verification)

**Recommendation:** **Option A** - Manager-initiated accounts align with Flavor Coffee's B2B business model and existing customer management practices.

---

### Decision 2: Pricing Strategy

**Option A: Fixed Catalog Pricing (Simplest)**
- One price per product variant (origin × roast × size)
- PriceConfiguration table (already exists)
- All customers pay same price

**Pros:**
- Simple to implement
- Transparent pricing
- No complex pricing logic

**Cons:**
- Cannot reward high-volume customers
- Cannot offer customer-specific discounts

**Option B: Customer-Tier Pricing**
- Add `pricingTier` field to Customer (STANDARD, PREMIUM, VIP)
- PriceConfiguration has base price
- Apply tier discount (e.g., VIP gets 10% off)

**Pros:**
- Flexible discounting
- Rewards loyal customers
- Simple to implement

**Cons:**
- Must define tier criteria
- Requires pricing logic in catalog API

**Option C: Customer-Specific Pricing**
- CustomerPricing junction table
- Override prices per customer per product
- Most flexible

**Pros:**
- Maximum flexibility
- Can negotiate individual prices

**Cons:**
- Complex to implement
- Hard to maintain
- Requires pricing management UI

**Recommendation:** **Option A for MVP**, then **Option B** after launch based on business need.

---

### Decision 3: Customer Portal Deployment

**Option A: Separate Domain (Recommended)**
- `shop.flavorcoffee.et` or `order.flavorcoffee.et`
- Separate React app
- Own build/deploy pipeline
- Clear security boundary

**Pros:**
- Professional branding
- Clear separation from internal ERP
- Independent scaling
- Easier to market

**Cons:**
- Additional hosting
- CORS configuration needed

**Option B: Subdirectory**
- `erp.flavorcoffee.et/customer-portal`
- Same app, different routes
- Shared deployment

**Pros:**
- Simpler deployment
- Shared infrastructure

**Cons:**
- Risk of internal ERP leakage
- Larger bundle size
- Less professional

**Recommendation:** **Option A** - Separate domain for professionalism and security.

---

### Decision 4: Order Approval for Customers

**Option A: Always Require Manager Approval (Recommended)**
- All customer orders go to PENDING_APPROVAL
- Manager reviews and approves
- Prevents errors and validates feasibility

**Pros:**
- Quality control
- Prevents impossible orders
- Manager can contact customer if issues
- Aligns with current workflow

**Cons:**
- Slower order processing
- Manager workload

**Option B: Auto-Approve Trusted Customers**
- VIP/long-term customers bypass approval
- Orders go straight to CONFIRMED
- Manager notified but not blocking

**Pros:**
- Faster fulfillment for good customers
- Reduces manager workload

**Cons:**
- Risk of stock shortages
- Requires trust criteria
- More complex logic

**Recommendation:** **Option A for MVP** - all customers require approval initially. After 6 months, evaluate Option B for trusted customers based on order history.

---

## FINAL RECOMMENDATIONS

### ✅ PROCEED with Customer Portal Development

**Why:**
- Core ERP foundation is excellent
- Order architecture is production-ready
- Gaps are well-defined and addressable
- Security risks are manageable with proper implementation
- Estimated 7 weeks is reasonable

### ⚠️ BUT ONLY AFTER:

1. **Complete Phase 1 (Authentication) First**
   - Do NOT build UI before authentication works
   - Do NOT expose any customer APIs before guards are in place
   - Do NOT skip security implementation

2. **Schema Migration is Critical**
   - Must add `userId` to Customer
   - Must add `CUSTOMER` to UserRole
   - Cannot proceed without this

3. **Customer Ownership Guard is Mandatory**
   - Must be implemented before ANY customer portal APIs
   - Must be tested thoroughly
   - Must prevent cross-customer data access

### 🚫 DO NOT:

- Do NOT modify existing order business logic
- Do NOT create a parallel order system
- Do NOT bypass manager approval for customers
- Do NOT trust client-provided prices or inventory data
- Do NOT mix customer and internal ERP routes
- Do NOT deploy to production without security audit

### ✅ SAFE TO REUSE:

- 100% of OrdersService business logic
- 100% of inventory reservation logic
- 100% of approval workflow
- 100% of financial integration
- Customer and Order database models

### 📊 SUCCESS CRITERIA:

**MVP Launch Criteria:**
1. ✅ 10 customers onboarded with working accounts
2. ✅ Customers can browse catalog and place orders
3. ✅ Manager approval workflow functioning
4. ✅ Zero cross-customer data leakage incidents
5. ✅ Order fulfillment time same as internal orders
6. ✅ Customer satisfaction survey > 8/10

**Security Audit Checklist:**
- [ ] Penetration testing passed
- [ ] No customer can access other customer's data
- [ ] No customer can access internal ERP functions
- [ ] Price manipulation attempts fail
- [ ] Inventory bypass attempts fail
- [ ] SQL injection tests passed
- [ ] XSS tests passed
- [ ] Session hijacking tests passed

---

## APPENDIX: TECHNICAL SPECIFICATIONS

### A. Database Migration SQL

```sql
-- 1. Add CUSTOMER to UserRole enum
ALTER TYPE "UserRole" ADD VALUE 'CUSTOMER';

-- 2. Add userId to Customer table
ALTER TABLE "customers" ADD COLUMN "userId" TEXT;
ALTER TABLE "customers" ADD CONSTRAINT "customers_userId_unique" UNIQUE ("userId");
ALTER TABLE "customers" ADD CONSTRAINT "customers_userId_fkey" 
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL;

-- 3. Make email mandatory for customers with accounts (enforced in app logic)
-- Note: Do NOT alter email column - enforce uniqueness only when creating account
```

### B. Sample API Request/Response

**Create Customer Order:**
```http
POST /api/v1/customer-portal/orders
Authorization: Bearer <customer-jwt-token>
Content-Type: application/json

{
  "deliveryDate": "2026-02-15",
  "deliveryAddress": "Main Branch - 123 Bole Road, Addis Ababa",
  "customerInstructions": "Please deliver in the morning",
  "lineItems": [
    {
      "originId": "uuid-yirgacheffe",
      "roastLevel": "MEDIUM",
      "packageSizeId": "uuid-1kg",
      "productForm": "WHOLE_BEAN",
      "quantity": 20,
      "unitPrice": 450.00  // Validated server-side
    },
    {
      "originId": "uuid-sidama",
      "roastLevel": "DARK",
      "packageSizeId": "uuid-1kg",
      "productForm": "WHOLE_BEAN",
      "quantity": 15,
      "unitPrice": 420.00
    }
  ]
}

Response 201 Created:
{
  "success": true,
  "data": {
    "id": "uuid",
    "orderNo": "ORD-2026-0045",
    "status": "PENDING_APPROVAL",
    "subtotal": 15300.00,
    "taxAmount": 2295.00,
    "totalAmount": 17595.00,
    "createdAt": "2026-01-20T10:30:00Z",
    "message": "Order submitted for approval"
  }
}
```

---

**END OF REPORT**

This investigation report provides a comprehensive analysis of the Flavor ERP system's readiness for a customer ordering portal. All findings are based on actual code inspection and represent the true state of the system as of January 2026.
