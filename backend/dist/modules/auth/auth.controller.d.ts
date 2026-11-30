import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
export declare class AuthController {
    private readonly authService;
    constructor(authService: AuthService);
    login(dto: LoginDto, req: Request, res: Response): Promise<{
        success: boolean;
        data: {
            accessToken: string;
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
        };
        message: string;
    }>;
    logout(userId: string, req: Request, res: Response): Promise<{
        success: boolean;
        data: null;
        message: string;
    }>;
    refresh(req: Request): Promise<{
        success: boolean;
        message: string;
        data?: undefined;
    } | {
        success: boolean;
        data: {
            accessToken: string;
        };
        message: string;
    }>;
    getMe(userId: string): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    changePassword(userId: string, dto: ChangePasswordDto): Promise<{
        success: boolean;
        data: null;
        message: string;
    }>;
}
