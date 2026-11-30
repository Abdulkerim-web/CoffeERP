"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
require("reflect-metadata");
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const testing_1 = require("@nestjs/testing");
const config_1 = require("@nestjs/config");
const jwt_1 = require("@nestjs/jwt");
const throttler_1 = require("@nestjs/throttler");
const constants_1 = require("@nestjs/common/constants");
const request = require("supertest");
const bcrypt = require("bcrypt");
const jwt_strategy_1 = require("./strategies/jwt.strategy");
const auth_service_1 = require("./auth.service");
const auth_controller_1 = require("./auth.controller");
const supplier_portal_controller_1 = require("../supplier-portal/supplier-portal.controller");
const mfa_controller_1 = require("../mfa/mfa.controller");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const block_customer_guard_1 = require("../../common/guards/block-customer.guard");
const skip_customer_block_decorator_1 = require("../../common/decorators/skip-customer-block.decorator");
describe('Phase 0 Security Foundation', () => {
    describe('Task 2: JwtStrategy CUSTOMER session validation', () => {
        let strategy;
        let prisma;
        beforeEach(() => {
            prisma = {
                user: { findUnique: jest.fn() },
                session: { findFirst: jest.fn() },
            };
            const config = {
                get: jest.fn().mockReturnValue('test-jwt-secret'),
            };
            strategy = new jwt_strategy_1.JwtStrategy(config, prisma);
        });
        it('allows CUSTOMER with an active, non-revoked, non-expired session', async () => {
            const user = {
                id: 'cust-user-1',
                employeeId: null,
                name: 'Cafe Owner',
                email: 'cafe@example.com',
                role: 'CUSTOMER',
                status: 'ACTIVE',
                department: null,
            };
            prisma.user.findUnique.mockResolvedValue(user);
            prisma.session.findFirst.mockResolvedValue({ id: 'sess-1' });
            const result = await strategy.validate({ sub: 'cust-user-1', role: 'CUSTOMER' });
            expect(result).toEqual(user);
            expect(prisma.session.findFirst).toHaveBeenCalledWith({
                where: {
                    userId: 'cust-user-1',
                    isRevoked: false,
                    expiresAt: { gt: expect.any(Date) },
                },
                select: { id: true },
            });
        });
        it('rejects CUSTOMER with revoked, expired, or missing session (UnauthorizedException)', async () => {
            prisma.user.findUnique.mockResolvedValue({
                id: 'cust-user-1',
                role: 'CUSTOMER',
                status: 'ACTIVE',
            });
            prisma.session.findFirst.mockResolvedValue(null);
            await expect(strategy.validate({ sub: 'cust-user-1', role: 'CUSTOMER' })).rejects.toThrow(common_1.UnauthorizedException);
        });
        it('preserves non-CUSTOMER employee behavior without querying Session table', async () => {
            const emp = {
                id: 'emp-1',
                employeeId: 'EMP-001',
                name: 'Manager',
                email: 'mgr@flavor.com',
                role: 'GENERAL_MANAGER',
                status: 'ACTIVE',
                department: 'Management',
            };
            prisma.user.findUnique.mockResolvedValue(emp);
            const result = await strategy.validate({ sub: 'emp-1', role: 'GENERAL_MANAGER' });
            expect(result).toEqual(emp);
            expect(prisma.session.findFirst).not.toHaveBeenCalled();
        });
    });
    describe('Task 3: AuthService.login response sanitization', () => {
        it('returns only id, name, email, role, status and strips sensitive fields', async () => {
            const passwordHash = await bcrypt.hash('secret123', 4);
            const prisma = {
                user: {
                    findUnique: jest.fn().mockResolvedValue({
                        id: 'u-1',
                        employeeId: 'EMP-001',
                        name: 'Test User',
                        email: 'test@flavor.com',
                        role: 'GENERAL_MANAGER',
                        status: 'ACTIVE',
                        department: 'Operations',
                        passwordHash,
                        mfaSecret: 'SUPER_SECRET_TOTP',
                        failedLoginAttempts: 0,
                        lockedUntil: null,
                    }),
                    update: jest.fn().mockResolvedValue({}),
                },
                session: { create: jest.fn().mockResolvedValue({}) },
                auditLog: { create: jest.fn().mockResolvedValue({}) },
            };
            const jwtService = {
                sign: jest.fn().mockReturnValue('mock-token'),
            };
            const config = {
                get: jest.fn().mockReturnValue('secret'),
            };
            const authService = new auth_service_1.AuthService(prisma, jwtService, config);
            const res = await authService.login({ identifier: 'test@flavor.com', password: 'secret123' });
            expect(res.user).toEqual({
                id: 'u-1',
                name: 'Test User',
                email: 'test@flavor.com',
                role: 'GENERAL_MANAGER',
                status: 'ACTIVE',
            });
            expect(res.user).not.toHaveProperty('employeeId');
            expect(res.user).not.toHaveProperty('department');
            expect(res.user).not.toHaveProperty('passwordHash');
            expect(res.user).not.toHaveProperty('mfaSecret');
            expect(res.user).not.toHaveProperty('failedLoginAttempts');
            expect(res.user).not.toHaveProperty('lockedUntil');
        });
    });
    describe('Task 4: SupplierPortalController identity fix', () => {
        it('passes req.user.id (not req.user.userId) to SupplierPortalService', async () => {
            const mockService = {
                getSupplierDashboard: jest.fn().mockResolvedValue({ ok: true }),
                getSupplierProfile: jest.fn().mockResolvedValue({ ok: true }),
                getPurchaseOrders: jest.fn().mockResolvedValue([]),
                getPurchaseOrderDetails: jest.fn().mockResolvedValue({}),
                getDeliveries: jest.fn().mockResolvedValue([]),
                getQualityResults: jest.fn().mockResolvedValue([]),
                getPaymentInformation: jest.fn().mockResolvedValue({}),
            };
            const controller = new supplier_portal_controller_1.SupplierPortalController(mockService);
            const req = { user: { id: 'sup-user-123' } };
            await controller.getDashboard(req);
            await controller.getProfile(req);
            await controller.getPurchaseOrders(req);
            await controller.getPurchaseOrderDetails(req, 'po-1');
            await controller.getDeliveries(req);
            await controller.getQualityResults(req);
            await controller.getPaymentInformation(req);
            expect(mockService.getSupplierDashboard).toHaveBeenCalledWith('sup-user-123');
            expect(mockService.getSupplierProfile).toHaveBeenCalledWith('sup-user-123');
            expect(mockService.getPurchaseOrders).toHaveBeenCalledWith('sup-user-123');
            expect(mockService.getPurchaseOrderDetails).toHaveBeenCalledWith('sup-user-123', 'po-1');
            expect(mockService.getDeliveries).toHaveBeenCalledWith('sup-user-123');
            expect(mockService.getQualityResults).toHaveBeenCalledWith('sup-user-123');
            expect(mockService.getPaymentInformation).toHaveBeenCalledWith('sup-user-123');
        });
    });
    describe('Task 5: AuthController login throttling & @SkipCustomerBlock()', () => {
        it('applies ThrottlerGuard to login handler', () => {
            const guards = Reflect.getMetadata(constants_1.GUARDS_METADATA, auth_controller_1.AuthController.prototype.login);
            expect(guards).toContain(throttler_1.ThrottlerGuard);
        });
        it('exempts login and refresh from BlockCustomerGuard', () => {
            expect(Reflect.getMetadata(skip_customer_block_decorator_1.SKIP_CUSTOMER_BLOCK_KEY, auth_controller_1.AuthController.prototype.login)).toBe(true);
            expect(Reflect.getMetadata(skip_customer_block_decorator_1.SKIP_CUSTOMER_BLOCK_KEY, auth_controller_1.AuthController.prototype.refresh)).toBe(true);
        });
    });
    describe('Task 6: MfaController OTP sanitization & TOTP login protection', () => {
        it('does not return OTP in SMS or Email OTP generation responses', async () => {
            const mockMfaService = {
                generateSmsOtp: jest.fn().mockResolvedValue('123456'),
                generateEmailOtp: jest.fn().mockResolvedValue('654321'),
            };
            const controller = new mfa_controller_1.MfaController(mockMfaService);
            const smsRes = await controller.generateSmsOtp({ id: 'u1' }, '+251900000000');
            expect(smsRes.success).toBe(true);
            expect(smsRes.data).toBeNull();
            const emailRes = await controller.generateEmailOtp({ id: 'u1', email: 'u1@flavor.com' });
            expect(emailRes.success).toBe(true);
            expect(emailRes.data).toBeNull();
        });
        it('protects /totp/verify-login with JwtAuthGuard + ThrottlerGuard and uses authenticated user.id', async () => {
            const guards = Reflect.getMetadata(constants_1.GUARDS_METADATA, mfa_controller_1.MfaController.prototype.verifyTotpLogin);
            expect(guards).toContain(jwt_auth_guard_1.JwtAuthGuard);
            expect(guards).toContain(throttler_1.ThrottlerGuard);
            const mockMfaService = {
                verifyTotpToken: jest.fn().mockResolvedValue(true),
            };
            const controller = new mfa_controller_1.MfaController(mockMfaService);
            const res = await controller.verifyTotpLogin({ id: 'auth-user-99' }, '123456');
            expect(mockMfaService.verifyTotpToken).toHaveBeenCalledWith('auth-user-99', '123456');
            expect(res).toEqual({
                success: true,
                data: null,
                message: 'TOTP verified successfully',
            });
        });
    });
    describe('HTTP Integration: BlockCustomerGuard (APP_GUARD) & Login ThrottlerGuard', () => {
        let TestErpController = class TestErpController {
            getInternal() {
                return { ok: true };
            }
            getPortalExempt() {
                return { ok: true };
            }
        };
        __decorate([
            (0, common_1.Get)('internal'),
            __metadata("design:type", Function),
            __metadata("design:paramtypes", []),
            __metadata("design:returntype", void 0)
        ], TestErpController.prototype, "getInternal", null);
        __decorate([
            (0, common_1.Get)('portal-exempt'),
            (0, skip_customer_block_decorator_1.SkipCustomerBlock)(),
            __metadata("design:type", Function),
            __metadata("design:paramtypes", []),
            __metadata("design:returntype", void 0)
        ], TestErpController.prototype, "getPortalExempt", null);
        TestErpController = __decorate([
            (0, common_1.Controller)('test-erp')
        ], TestErpController);
        let app;
        let jwtService;
        beforeAll(async () => {
            const moduleRef = await testing_1.Test.createTestingModule({
                imports: [
                    throttler_1.ThrottlerModule.forRoot([{ ttl: 60000, limit: 2 }]),
                    jwt_1.JwtModule.register({ secret: 'integration-secret' }),
                ],
                controllers: [auth_controller_1.AuthController, TestErpController],
                providers: [
                    core_1.Reflector,
                    {
                        provide: config_1.ConfigService,
                        useValue: { get: jest.fn().mockReturnValue('integration-secret') },
                    },
                    {
                        provide: auth_service_1.AuthService,
                        useValue: {
                            login: jest.fn().mockResolvedValue({
                                accessToken: 'a',
                                refreshToken: 'r',
                                user: { id: 'u1', name: 'U', email: 'u@x.com', role: 'GENERAL_MANAGER', status: 'ACTIVE' },
                            }),
                        },
                    },
                    {
                        provide: core_1.APP_GUARD,
                        useClass: block_customer_guard_1.BlockCustomerGuard,
                    },
                ],
            }).compile();
            app = moduleRef.createNestApplication();
            await app.init();
            jwtService = moduleRef.get(jwt_1.JwtService);
        });
        afterAll(async () => {
            await app.close();
        });
        it('blocks CUSTOMER JWT on internal ERP route with 403 Forbidden', async () => {
            const customerToken = jwtService.sign({ sub: 'c1', role: 'CUSTOMER' });
            await request(app.getHttpServer())
                .get('/test-erp/internal')
                .set('Authorization', `Bearer ${customerToken}`)
                .expect(403);
        });
        it('allows CUSTOMER JWT on @SkipCustomerBlock() route with 200 OK', async () => {
            const customerToken = jwtService.sign({ sub: 'c1', role: 'CUSTOMER' });
            await request(app.getHttpServer())
                .get('/test-erp/portal-exempt')
                .set('Authorization', `Bearer ${customerToken}`)
                .expect(200);
        });
        it('allows employee JWT on internal ERP route with 200 OK', async () => {
            const empToken = jwtService.sign({ sub: 'e1', role: 'GENERAL_MANAGER' });
            await request(app.getHttpServer())
                .get('/test-erp/internal')
                .set('Authorization', `Bearer ${empToken}`)
                .expect(200);
        });
        it('enforces ThrottlerGuard on POST /auth/login (returns 429 after limit)', async () => {
            await request(app.getHttpServer())
                .post('/auth/login')
                .send({ identifier: 'a@b.com', password: 'pw' })
                .expect(200);
            await request(app.getHttpServer())
                .post('/auth/login')
                .send({ identifier: 'a@b.com', password: 'pw' })
                .expect(200);
            await request(app.getHttpServer())
                .post('/auth/login')
                .send({ identifier: 'a@b.com', password: 'pw' })
                .expect(429);
        });
    });
});
//# sourceMappingURL=phase0-security.spec.js.map