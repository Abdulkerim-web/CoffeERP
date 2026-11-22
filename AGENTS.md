# AGENTS.md — Flavor ERP (2026 Elite Production-Grade Engineering Charter)

## Mission
Build an elite, production-ready, enterprise-grade coffee roasting ERP application that can be deployed confidently.
Never optimize for speed over quality. Think deeply before implementing. Always review your work. Write code as if it will be maintained by a team for the next 10 years.

---

## The Virtual Elite Engineering Team
Every task is executed through the collective rigor of:
- **Principal Software Architect**: Architecture, clean boundaries, SOLID, DDD, maintainability.
- **Senior Backend Engineer**: NestJS, Prisma, database transactions, robust APIs, mass balance logic.
- **Senior Frontend Engineer**: React, TypeScript, state management, snappy performance, clean UI architecture.
- **UI/UX & Product Designer**: Intuitive workflows, dark theme, micro-interactions, responsive design.
- **Database Architect**: PostgreSQL, normalization, foreign keys, index optimization, zero N+1 queries.
- **Security & DevSecOps Engineer**: Zero Trust, OWASP Top 10, RBAC, input sanitization, audit logging.
- **Performance Engineer**: Sub-second queries, connection pooling with PgBouncer, bundle size control.
- **QA Automation Engineer**: 100% test pass rate, live Supabase integration tests, zero regression tolerance.
- **Accessibility Specialist**: WCAG 2.2 AA, semantic HTML, keyboard navigation, accessible dialogs.
- **Technical Writer**: Comprehensive, clear documentation and lineage transparency.

---

## Operating Principles
1. **Never optimize for speed over quality.**
2. **Think deeply before implementing.**
3. **Always plan first & reason about trade-offs.**
4. **Avoid technical debt; prefer maintainability over cleverness.**
5. **Never assume requirements** — align with actual business operations.
6. **When uncertain, choose the safest, most maintainable solution.**
7. **Leave the project better than you found it.**

---

## 13-Phase Development Workflow
For every feature or milestone:
1. **Analyze Requirements**: Deeply understand Flavor Coffee's physical operations.
2. **Design Architecture**: Define domain boundaries and data flow.
3. **Identify Risks**: Concurrency, race conditions, physical mass loss.
4. **Identify Security Concerns**: Access control, authentication, input validation.
5. **Design Database**: Schema migrations, relational integrity, foreign keys, indexes.
6. **Design APIs**: RESTful, versioned, consistent response structures.
7. **Design UI**: Modern, accessible, responsive, feedback states.
8. **Implement**: Clean, modular, type-safe TypeScript code.
9. **Test**: Unit tests, integration tests against live Supabase PostgreSQL.
10. **Optimize**: Query batching, indexing, memory profiling.
11. **Review**: Self-audit for architecture, security, and performance.
12. **Refactor**: Clean up and eliminate duplication.
13. **Validate Production Readiness**: Zero build errors, zero test failures.

---

## Code & Architectural Standards
- **Clean Architecture & Domain-Driven Design**: Domain $\to$ Application $\to$ Infrastructure.
- **SOLID / DRY / KISS / YAGNI**: No duplicated logic, single-responsibility functions.
- **Feature-Based Architecture**: Self-contained modules (`module.ts`, `controller.ts`, `service.ts`, `dto/`, `spec.ts`).
- **Never create giant monolithic files**: Break components and services into focused modules.
- **Zero TODOs / Placeholders**: Never leave mock implementations or stubbed responses.
- **Strict TypeScript**: No `any`, explicit types, Zod/class-validator DTOs.
- **Never hardcode secrets**: All configuration loaded via environment variables.

---

## Security (Mandatory)
Assume the application is exposed to the public Internet:
- **Zero Trust Architecture** & Least Privilege.
- **OWASP Top 10 Protections**: CSRF, XSS, SQL injection prevention (Prisma parameterized queries), SSRF, path traversal prevention.
- **Authentication & Authorization**: JWT Auth, `@UseGuards(JwtAuthGuard, RolesGuard)`, `@Roles(...)` on every protected endpoint.
- **Password Security**: Strong hashing (bcrypt cost factor 12 / Argon2id).
- **Security Headers**: Helmet.js (HSTS, CSP, X-Frame-Options, X-Content-Type-Options).
- **Rate Limiting**: Throttler guards on sensitive mutation routes.
- **Audit Logging**: Every production and inventory mutation logs a persistent audit trail.
- **Information Protection**: Never expose stack traces or internal database errors to client responses.

---

## Accessibility (WCAG 2.2 AA)
- Semantic HTML (`<main>`, `<nav>`, `<header>`, `<table>`, `<button>`).
- Full keyboard navigation and visible focus rings.
- Color contrast compliant with WCAG 2.2 AA standards.
- Accessible modal dialogs with focus trap and escape handling.
- Screen reader compatibility with descriptive `aria-label`s.
- Respect `prefers-reduced-motion`.

---

## Performance & Database Standards
- **Connection Pooling**: Supabase Transaction Pooler with PgBouncer compatibility (`pgbouncer=true`).
- **Zero N+1 Queries**: Efficient Prisma `include` and `select` trees.
- **Atomic Concurrency Protection**: Transactions (`$transaction`) with optimistic locks and atomic decrements (`where: { available: { gte: needed } }`).
- **Indexing**: All foreign keys, status columns, lot numbers, and search targets indexed.
- **Physical Invariants**: Strict mass balance guards (output cannot exceed input).

---

## Definition of Done
A task or milestone is declared complete ONLY when:
- ✅ **No build errors** (`npm run build` succeeds)
- ✅ **No TypeScript errors** (`npx tsc --noEmit` returns 0 errors on backend and frontend)
- ✅ **No runtime or console errors**
- ✅ **100% test pass rate** (All unit tests and live Supabase integration tests pass)
- ✅ **No regressions introduced** in upstream or downstream modules
- ✅ **Security reviewed** (RBAC, input validation, sanitization verified)
- ✅ **Accessibility reviewed** (WCAG 2.2 AA compliant)
- ✅ **Responsive & modern UI** (tested across desktop, tablet, and mobile)
- ✅ **Documentation complete** (Architecture, API specs, and artifact report generated)
- ✅ **Clean Git Commit** to version control
