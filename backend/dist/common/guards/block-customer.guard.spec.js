"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const jwt_1 = require("@nestjs/jwt");
const config_1 = require("@nestjs/config");
const block_customer_guard_1 = require("./block-customer.guard");
describe('BlockCustomerGuard', () => {
    let guard;
    let jwtService;
    let configService;
    function buildContext(user, skip = false, authHeader) {
        const mockReflector = {
            getAllAndOverride: jest.fn().mockReturnValue(skip),
        };
        guard.reflector = mockReflector;
        return {
            getHandler: () => ({}),
            getClass: () => ({}),
            switchToHttp: () => ({
                getRequest: () => ({
                    user,
                    headers: authHeader ? { authorization: authHeader } : {},
                }),
            }),
        };
    }
    beforeEach(async () => {
        jwtService = { verifyAsync: jest.fn() };
        configService = { get: jest.fn().mockReturnValue('test-secret') };
        const module = await testing_1.Test.createTestingModule({
            providers: [
                block_customer_guard_1.BlockCustomerGuard,
                {
                    provide: core_1.Reflector,
                    useValue: { getAllAndOverride: jest.fn() },
                },
                {
                    provide: jwt_1.JwtService,
                    useValue: jwtService,
                },
                {
                    provide: config_1.ConfigService,
                    useValue: configService,
                },
            ],
        }).compile();
        guard = module.get(block_customer_guard_1.BlockCustomerGuard);
    });
    it('should be defined', () => {
        expect(guard).toBeDefined();
    });
    describe('CUSTOMER role via req.user', () => {
        it('blocks CUSTOMER users on regular (undecorated) routes', async () => {
            const ctx = buildContext({ role: 'CUSTOMER' }, false);
            await expect(guard.canActivate(ctx)).rejects.toThrow(common_1.ForbiddenException);
        });
        it('allows CUSTOMER users on routes decorated with @SkipCustomerBlock()', async () => {
            const ctx = buildContext({ role: 'CUSTOMER' }, true);
            await expect(guard.canActivate(ctx)).resolves.toBe(true);
        });
    });
    describe('CUSTOMER role via Bearer JWT (when APP_GUARD runs before JwtAuthGuard)', () => {
        it('blocks CUSTOMER JWT on undecorated routes even when req.user is undefined', async () => {
            jwtService.verifyAsync.mockResolvedValue({ sub: 'cust-1', role: 'CUSTOMER' });
            const ctx = buildContext(undefined, false, 'Bearer valid-customer-jwt');
            await expect(guard.canActivate(ctx)).rejects.toThrow(common_1.ForbiddenException);
            expect(jwtService.verifyAsync).toHaveBeenCalledWith('valid-customer-jwt', {
                secret: 'test-secret',
            });
        });
        it('allows non-CUSTOMER JWT when req.user is undefined', async () => {
            jwtService.verifyAsync.mockResolvedValue({ sub: 'emp-1', role: 'GENERAL_MANAGER' });
            const ctx = buildContext(undefined, false, 'Bearer valid-manager-jwt');
            await expect(guard.canActivate(ctx)).resolves.toBe(true);
        });
        it('passes invalid/expired JWT through so JwtAuthGuard returns 401', async () => {
            jwtService.verifyAsync.mockRejectedValue(new Error('jwt expired'));
            const ctx = buildContext(undefined, false, 'Bearer expired-jwt');
            await expect(guard.canActivate(ctx)).resolves.toBe(true);
        });
    });
    describe('Non-CUSTOMER roles', () => {
        const erpRoles = [
            'GENERAL_MANAGER',
            'OPERATIONS_MANAGER',
            'SALES_REP',
            'ACCOUNTANT',
            'ROAST_MASTER',
            'QUALITY_INSPECTOR',
            'STOREKEEPER',
            'DELIVERY_DRIVER',
            'SUPPLIER',
            'HR_MANAGER',
        ];
        it.each(erpRoles)('allows %s role users unconditionally', async (role) => {
            const ctx = buildContext({ role }, false);
            await expect(guard.canActivate(ctx)).resolves.toBe(true);
        });
    });
    describe('Unauthenticated requests', () => {
        it('passes when req.user is undefined and no Authorization header is present', async () => {
            const ctx = buildContext(undefined, false);
            await expect(guard.canActivate(ctx)).resolves.toBe(true);
        });
    });
});
//# sourceMappingURL=block-customer.guard.spec.js.map