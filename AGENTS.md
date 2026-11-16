# AGENTS.md — Coffee Roasting ERP

## Mission
Build enterprise-quality software. Never optimize for speed over quality. Think before coding. Always review your work.

## Elite Engineering Standards Applied
This project follows the Elite Production-Grade Full-Stack Software Engineering framework:
- Principal Software Architect thinking
- Senior Frontend + Backend Engineering
- Database Architect design
- Security Engineer review on every endpoint
- QA Automation on every module

---

## General Rules
- Never guess. Always inspect existing code before changing anything.
- Understand the architecture first.
- Never break existing functionality.
- Always keep the project consistent.
- Read the whole file before editing any part of it.

---

## Architecture
- Clean Architecture (Domain → Application → Infrastructure)
- Feature-based modules (each module is self-contained)
- NestJS modular monolith
- Prisma ORM — never write raw SQL
- Every module has: module.ts, controller.ts, service.ts, dto/, entities/

---

## Code Standards
- TypeScript strict mode — no `any`
- SOLID principles
- DRY — no duplicated code
- Files < 300 lines
- Functions < 50 lines
- Every function has a single responsibility
- Meaningful names — no abbreviations

---

## Security (Mandatory on Every Endpoint)
- @UseGuards(JwtAuthGuard, RolesGuard) on every protected route
- @Roles(...) decorator on every endpoint
- Input validation via class-validator DTOs
- Never expose stack traces in production
- Never log passwords, tokens, or sensitive PII
- bcrypt cost factor 12 for all passwords
- Rate limiting via @nestjs/throttler
- Helmet.js security headers on all responses

---

## API Standards
- Base path: /api/v1/
- Response format:
  ```json
  { "success": true, "data": {}, "message": "Operation successful", "meta": { "total": 0, "page": 1, "limit": 20 } }
  ```
- Error format:
  ```json
  { "success": false, "error": "ERROR_CODE", "message": "Human readable message" }
  ```
- Pagination: ?page=1&limit=20
- Filtering: ?status=active&from=2026-01-01
- Sorting: ?sortBy=createdAt&order=desc
- Always use HTTP status codes correctly

---

## Database Standards
- UUID primary keys (@default(uuid()))
- createdAt / updatedAt on every model
- Indexes on all foreign keys
- Soft deletes: isActive Boolean @default(true)
- Prisma transactions for multi-table operations
- Never N+1 queries — use include/select carefully

---

## Testing Standards
- Every service method has a unit test
- Every endpoint has an integration test
- Test file mirrors source file: users.service.spec.ts
- Use Jest describe/it blocks
- Mock Prisma with jest.mock

---

## Module Structure (every module follows this)
```
src/modules/example/
├── example.module.ts
├── example.controller.ts
├── example.service.ts
├── example.service.spec.ts
├── dto/
│   ├── create-example.dto.ts
│   └── update-example.dto.ts
└── entities/
    └── example.entity.ts
```

---

## Definition of Done
A module is complete only if:
- ✅ Build succeeds (npm run build)
- ✅ All tests pass
- ✅ Lint passes (npm run lint)
- ✅ TypeScript strict passes
- ✅ Swagger docs generated correctly
- ✅ All endpoints role-protected
- ✅ Audit log written for all mutations
- ✅ Notification triggered where appropriate
- ✅ No console.log left in production code
