import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
export declare class AuthService {
    private readonly prisma;
    private readonly jwtService;
    private readonly config;
    constructor(prisma: PrismaService, jwtService: JwtService, config: ConfigService);
    login(dto: LoginDto, ipAddress?: string, userAgent?: string): Promise<{
        accessToken: string;
        refreshToken: string;
        user: {
            salesRep?: {
                id: string;
                status: import(".prisma/client").$Enums.UserStatus;
                repCode: string;
                fullName: string;
            } | undefined;
            id: string;
            name: string;
            email: string;
            role: import(".prisma/client").$Enums.UserRole;
            status: "ACTIVE";
        };
    }>;
    logout(userId: string, refreshToken: string): Promise<void>;
    refreshTokens(refreshToken: string): Promise<{
        accessToken: string;
    }>;
    getMe(userId: string): Promise<{
        salesRep?: {
            id: string;
            status: import(".prisma/client").$Enums.UserStatus;
            repCode: string;
            fullName: string;
        } | undefined;
        id: string;
        employeeId: string;
        email: string;
        name: string;
        phone: string | null;
        role: import(".prisma/client").$Enums.UserRole;
        status: import(".prisma/client").$Enums.UserStatus;
        department: string;
        avatarUrl: string | null;
        avatarColor: string;
        lastLoginAt: Date | null;
        createdAt: Date;
    }>;
    changePassword(userId: string, dto: ChangePasswordDto): Promise<void>;
    private generateAccessToken;
    private generateRefreshToken;
}
