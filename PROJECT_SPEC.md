# Flavor ERP — Project Specification (2026)

## Project Name
Flavor ERP (Specialty Coffee Roasting & Production ERP)

---

# Vision
Build a modern, scalable, enterprise-grade ERP tailored specifically to the real-world operational workflow of Flavor Coffee. From bean sourcing and direct farmer relationships to quality control, green warehousing, precision roasting, grinding, packaging, commercial finished goods fulfillment, and financial accounting.

---

# Business Goals
1. **Total Batch Traceability**: Provide an unbroken 5-tier genealogy from customer retail packages back through roasting, grinding, green coffee lots, QC inspections, and farmer purchase orders.
2. **Physical Inventory Accuracy & Loss Minimization**: Enforce physical mass balances across every transformation (receiving weight loss, moisture loss in roasting, bean-to-ground loss in grinding, packaging scrap).
3. **Operational Efficiency & Single-Origin Integrity**: Streamline warehouse dispatch with FIFO auto-allocation while strictly preventing illegal cross-origin or cross-roast blending.
4. **Enterprise Scalability & Compliance**: Support high-volume commercial café/hotel client fulfillment with Zero Trust security, strict RBAC, and audit logging.

---

# Target Users & Personas
- **General Manager / Operations Director**: Executive dashboards, business intelligence, cross-department approvals.
- **Head Roaster / Production Manager**: Creates roasting schedules, monitors profile curves, manages machines.
- **Grinder / Packaging Operator**: Executes grinding jobs, logs packaging runs, monitors packaging material stock.
- **Storekeeper / Inventory Manager**: Final acceptance of green coffee, physical warehouse management, stock ledger.
- **Quality Control (QC) Inspector**: Moisture testing, defect analysis, green coffee grading (SCA standard), cupping score.
- **Procurement Officer**: Sourcing agreements, supplier performance tracking, Purchase Orders.
- **Sales Representative**: Client relations (cafés, hotels, restaurants), wholesale orders, price tiering.
- **Accountant / Finance**: Accounts payable/receivable, payroll, inventory valuation, cost-of-goods-sold (COGS).
- **Delivery Driver**: Dispatch route planning, proof of delivery signatures, vehicle tracking.
- **Supplier Portal User**: Cooperative/farmer shipment tracking, purchase contract status.

---

# Functional Workflow Architecture
The core production engine follows the physical coffee journey:
```
Supplier Sourcing
  └── Purchase Order (PO)
        └── Physical Receiving & GRN
              └── Temporary Holding (Quarantine)
                    └── QC Inspection (Moisture, Defects, SCA Grade)
                          └── Storekeeper Final Acceptance
                                └── Usable Green Coffee Inventory
                                      └── Roasting Job (Medium, Dark, etc. with Mass Loss Tracking)
                                            └── Roasted Coffee Inventory
                                                  ├── Grinding Job (Optional: Espresso, Filter, French Press)
                                                  │     └── Ground Coffee Inventory
                                                  └── Packaging Operations (500g, 1kg, 2kg, 5kg | Plastic vs Standard)
                                                        └── Finished Goods Store (WH-FINISHED)
                                                              └── Sales Orders & Commercial Fulfillment
```

---

# Non-Functional Requirements
- **Reliability & Concurrency**: Atomic Prisma transactions with optimistic concurrency guards.
- **Security**: OWASP Top 10, Zero Trust, JWT Authentication, RBAC on every endpoint.
- **Performance**: Sub-100ms API responses, connection pooling with PgBouncer, optimized database indexing.
- **Accessibility**: Full WCAG 2.2 AA compliance, keyboard navigation, high color contrast.
- **Maintainability**: Clean Architecture, strict TypeScript, modular components, zero technical debt.

---

# Technology Stack
- **Backend**: NestJS 11 + TypeScript + Prisma ORM 6
- **Database**: PostgreSQL on Supabase with PgBouncer connection pooling
- **Frontend**: React 19 + TypeScript + Vite + TailwindCSS
- **State & Networking**: Axios + Zustand
- **Documentation**: Swagger / OpenAPI 3.0
- **Testing**: Jest + Supertest (Unit tests + Live Supabase integration tests)

---

# Milestone Progress
- [x] **Phase 1: Sourcing & Quality**: Suppliers, Procurement, Receiving, QC Inspection, Storekeeper Acceptance.
- [x] **Phase 2: Green Coffee & Roasting**: Usable green inventory, Roasting Jobs, Roasting Batches, Yield & Loss tracking.
- [x] **Phase 3: Roasted Coffee & Grinding**: Roasted Coffee Inventory, Grinding Operations, Ground Coffee Lots, 5-Tier Genealogy.
- [x] **Phase 4: Packaging & Finished Goods**: Packaging Jobs (Whole Bean vs Ground), Packaging Materials Inventory, Physical Mass Guard, Finished Goods Store (`WH-FINISHED`).
- [ ] **Phase 5: Commercial Sales & Fulfillment**: Wholesale Customers (Cafés, Hotels), Sales Orders, Price Tiers, Delivery & Dispatch.
- [ ] **Phase 6: Finance & Accounting**: Invoicing, Customer Payments, COGS, Expense tracking, Payroll.
- [ ] **Phase 7: Human Resources**: Attendance, Leave management, Employee roles.
- [ ] **Phase 8: Enterprise Intelligence**: Executive BI, Predictive reordering, Automated alerts, Audit trail.
