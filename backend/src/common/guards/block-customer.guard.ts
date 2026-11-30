import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Optional,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { SKIP_CUSTOMER_BLOCK_KEY } from '../decorators/skip-customer-block.decorator';

/**
 * BlockCustomerGuard
 *
 * Prevents users with role CUSTOMER from accessing internal ERP endpoints.
 *
 * Execution order & identity resolution:
 *  - Registered as a global APP_GUARD in AppModule.
 *  - In NestJS, global APP_GUARD providers execute BEFORE controller/route-level
 *    @UseGuards(JwtAuthGuard) decorators. Therefore, request.user is often not
 *    populated yet when this guard runs on controllers that apply JwtAuthGuard
 *    at the controller or handler level.
 *  - To guarantee customer identity is available:
 *      1. If request.user is already populated, check request.user.role directly.
 *      2. Otherwise, if an Authorization: Bearer <token> header is present,
 *         verify the JWT signature/expiration using JwtService + JWT_SECRET and
 *         inspect payload.role.
 *      3. If no token is present or the token is invalid/expired, allow the
 *         request to proceed so the route's own JwtAuthGuard (or public handler)
 *         handles authentication / 401 appropriately.
 *  - If role === 'CUSTOMER', the request is rejected with 403 Forbidden unless
 *    the handler or controller is decorated with @SkipCustomerBlock().
 */
@Injectable()
export class BlockCustomerGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Optional() private readonly jwtService?: JwtService,
    @Optional() private readonly configService?: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const skip = this.reflector.getAllAndOverride<boolean>(SKIP_CUSTOMER_BLOCK_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (skip) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    let role: string | undefined = request.user?.role;

    if (!role) {
      const authHeader: string | undefined = request.headers?.authorization;
      if (authHeader && authHeader.startsWith('Bearer ') && this.jwtService) {
        const token = authHeader.slice(7).trim();
        if (token) {
          try {
            const secret = this.configService?.get<string>('JWT_SECRET');
            const payload = await this.jwtService.verifyAsync<{ sub?: string; role?: string }>(
              token,
              secret ? { secret } : undefined,
            );
            role = payload?.role;
          } catch {
            // Invalid or expired token — let JwtAuthGuard handle 401
            return true;
          }
        }
      }
    }

    if (role === 'CUSTOMER') {
      throw new ForbiddenException(
        'Portal accounts cannot access internal ERP endpoints.',
      );
    }

    return true;
  }
}
