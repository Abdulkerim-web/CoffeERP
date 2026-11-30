import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { BlockCustomerGuard } from './block-customer.guard';

/**
 * Unit tests for BlockCustomerGuard.
 *
 * Verifies:
 *  - CUSTOMER role users are blocked (403) on undecorated routes (via req.user or Bearer JWT)
 *  - Non-CUSTOMER authenticated users always pass
 *  - Unauthenticated or invalid-token requests pass (JwtAuthGuard handles 401 separately)
 *  - @SkipCustomerBlock() decorator exempts a route for CUSTOMER users
 */
describe('BlockCustomerGuard', () => {
  let guard: BlockCustomerGuard;
  let jwtService: { verifyAsync: jest.Mock };
  let configService: { get: jest.Mock };

  function buildContext(
    user: { role: string } | undefined,
    skip = false,
    authHeader?: string,
  ): ExecutionContext {
    const mockReflector = {
      getAllAndOverride: jest.fn().mockReturnValue(skip),
    } as unknown as Reflector;

    (guard as any).reflector = mockReflector;

    return {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({
          user,
          headers: authHeader ? { authorization: authHeader } : {},
        }),
      }),
    } as unknown as ExecutionContext;
  }

  beforeEach(async () => {
    jwtService = { verifyAsync: jest.fn() };
    configService = { get: jest.fn().mockReturnValue('test-secret') };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BlockCustomerGuard,
        {
          provide: Reflector,
          useValue: { getAllAndOverride: jest.fn() },
        },
        {
          provide: JwtService,
          useValue: jwtService,
        },
        {
          provide: ConfigService,
          useValue: configService,
        },
      ],
    }).compile();

    guard = module.get<BlockCustomerGuard>(BlockCustomerGuard);
  });

  it('should be defined', () => {
    expect(guard).toBeDefined();
  });

  describe('CUSTOMER role via req.user', () => {
    it('blocks CUSTOMER users on regular (undecorated) routes', async () => {
      const ctx = buildContext({ role: 'CUSTOMER' }, false);
      await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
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
      await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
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

    it.each(erpRoles)(
      'allows %s role users unconditionally',
      async (role) => {
        const ctx = buildContext({ role }, false);
        await expect(guard.canActivate(ctx)).resolves.toBe(true);
      },
    );
  });

  describe('Unauthenticated requests', () => {
    it('passes when req.user is undefined and no Authorization header is present', async () => {
      const ctx = buildContext(undefined, false);
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
    });
  });
});
