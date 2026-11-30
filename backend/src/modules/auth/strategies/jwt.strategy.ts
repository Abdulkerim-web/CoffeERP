import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../prisma/prisma.service';

interface JwtPayload {
  sub: string;
  role: string;
  iat?: number;
  exp?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('JWT_SECRET')!,
    });
  }

  async validate(payload: JwtPayload) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        employeeId: true,
        name: true,
        email: true,
        role: true,
        status: true,
        department: true,
        portal_customer: {
          select: { portalIsActive: true },
        },
      },
    });

    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('User not found or inactive.');
    }

    // For CUSTOMER-role tokens, validate that portal access is active and an active session exists.
    // This enforces server-side approval/activation and session revocation for portal accounts.
    // Non-CUSTOMER (ERP staff) sessions are not checked here — their sessions
    // are managed via the logout/refresh flow and 15-minute token expiry.
    if (payload.role === 'CUSTOMER') {
      if (!user.portal_customer || !user.portal_customer.portalIsActive) {
        throw new UnauthorizedException(
          'Customer portal access is not active.',
        );
      }

      const activeSession = await this.prisma.session.findFirst({
        where: {
          userId: payload.sub,
          isRevoked: false,
          expiresAt: { gt: new Date() },
        },
        select: { id: true },
      });

      if (!activeSession) {
        throw new UnauthorizedException(
          'Session has been revoked or expired. Please log in again.',
        );
      }
    }

    return user;
  }
}

