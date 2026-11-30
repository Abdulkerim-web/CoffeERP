import 'reflect-metadata';
import { Controller, Get, INestApplication, UnauthorizedException } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import * as request from 'supertest';
import * as bcrypt from 'bcrypt';
import { JwtStrategy } from './strategies/jwt.strategy';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { SupplierPortalController } from '../supplier-portal/supplier-portal.controller';
import { MfaController } from '../mfa/mfa.controller';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { BlockCustomerGuard } from '../../common/guards/block-customer.guard';
import { SKIP_CUSTOMER_BLOCK_KEY, SkipCustomerBlock } from '../../common/decorators/skip-customer-block.decorator';

describe('Phase 0 Security Foundation', () => {
  describe('Task 2: JwtStrategy CUSTOMER session validation', () => {
    let strategy: JwtStrategy;
    let prisma: any;

    beforeEach(() => {
      prisma = {
        user: { findUnique: jest.fn() },
        session: { findFirst: jest.fn() },
      };
      const config = {
        get: jest.fn().mockReturnValue('test-jwt-secret'),
      } as unknown as ConfigService;

      strategy = new JwtStrategy(config, prisma);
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

      await expect(
        strategy.validate({ sub: 'cust-user-1', role: 'CUSTOMER' }),
      ).rejects.toThrow(UnauthorizedException);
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
      const prisma: any = {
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
      } as unknown as JwtService;
      const config = {
        get: jest.fn().mockReturnValue('secret'),
      } as unknown as ConfigService;

      const authService = new AuthService(prisma, jwtService, config);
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
      const mockService: any = {
        getSupplierDashboard: jest.fn().mockResolvedValue({ ok: true }),
        getSupplierProfile: jest.fn().mockResolvedValue({ ok: true }),
        getPurchaseOrders: jest.fn().mockResolvedValue([]),
        getPurchaseOrderDetails: jest.fn().mockResolvedValue({}),
        getDeliveries: jest.fn().mockResolvedValue([]),
        getQualityResults: jest.fn().mockResolvedValue([]),
        getPaymentInformation: jest.fn().mockResolvedValue({}),
      };

      const controller = new SupplierPortalController(mockService);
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
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        AuthController.prototype.login,
      );
      expect(guards).toContain(ThrottlerGuard);
    });

    it('exempts login and refresh from BlockCustomerGuard', () => {
      expect(
        Reflect.getMetadata(SKIP_CUSTOMER_BLOCK_KEY, AuthController.prototype.login),
      ).toBe(true);
      expect(
        Reflect.getMetadata(SKIP_CUSTOMER_BLOCK_KEY, AuthController.prototype.refresh),
      ).toBe(true);
    });
  });

  describe('Task 6: MfaController OTP sanitization & TOTP login protection', () => {
    it('does not return OTP in SMS or Email OTP generation responses', async () => {
      const mockMfaService: any = {
        generateSmsOtp: jest.fn().mockResolvedValue('123456'),
        generateEmailOtp: jest.fn().mockResolvedValue('654321'),
      };
      const controller = new MfaController(mockMfaService);

      const smsRes = await controller.generateSmsOtp({ id: 'u1' }, '+251900000000');
      expect(smsRes.success).toBe(true);
      expect(smsRes.data).toBeNull();

      const emailRes = await controller.generateEmailOtp({ id: 'u1', email: 'u1@flavor.com' });
      expect(emailRes.success).toBe(true);
      expect(emailRes.data).toBeNull();
    });

    it('protects /totp/verify-login with JwtAuthGuard + ThrottlerGuard and uses authenticated user.id', async () => {
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        MfaController.prototype.verifyTotpLogin,
      );
      expect(guards).toContain(JwtAuthGuard);
      expect(guards).toContain(ThrottlerGuard);

      const mockMfaService: any = {
        verifyTotpToken: jest.fn().mockResolvedValue(true),
      };
      const controller = new MfaController(mockMfaService);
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
    @Controller('test-erp')
    class TestErpController {
      @Get('internal')
      getInternal() {
        return { ok: true };
      }

      @Get('portal-exempt')
      @SkipCustomerBlock()
      getPortalExempt() {
        return { ok: true };
      }
    }

    let app: INestApplication;
    let jwtService: JwtService;

    beforeAll(async () => {
      const moduleRef = await Test.createTestingModule({
        imports: [
          ThrottlerModule.forRoot([{ ttl: 60000, limit: 2 }]),
          JwtModule.register({ secret: 'integration-secret' }),
        ],
        controllers: [AuthController, TestErpController],
        providers: [
          Reflector,
          {
            provide: ConfigService,
            useValue: { get: jest.fn().mockReturnValue('integration-secret') },
          },
          {
            provide: AuthService,
            useValue: {
              login: jest.fn().mockResolvedValue({
                accessToken: 'a',
                refreshToken: 'r',
                user: { id: 'u1', name: 'U', email: 'u@x.com', role: 'GENERAL_MANAGER', status: 'ACTIVE' },
              }),
            },
          },
          {
            provide: APP_GUARD,
            useClass: BlockCustomerGuard,
          },
        ],
      }).compile();

      app = moduleRef.createNestApplication();
      await app.init();
      jwtService = moduleRef.get(JwtService);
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
