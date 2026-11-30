import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
export declare class UsersController {
    private readonly usersService;
    constructor(usersService: UsersService);
    create(dto: CreateUserDto, createdBy: string): Promise<{
        success: boolean;
        data: {
            id: string;
            employeeId: string;
            email: string;
            name: string;
            phone: string | null;
            role: import(".prisma/client").$Enums.UserRole;
            status: import(".prisma/client").$Enums.UserStatus;
            department: string;
            avatarColor: string;
            createdAt: Date;
        };
        message: string;
    }>;
    findAll(query: PaginationDto): Promise<{
        success: boolean;
        data: {
            id: string;
            employeeId: string;
            email: string;
            name: string;
            phone: string | null;
            role: import(".prisma/client").$Enums.UserRole;
            status: import(".prisma/client").$Enums.UserStatus;
            department: string;
            avatarColor: string;
            lastLoginAt: Date | null;
            createdAt: Date;
        }[];
        meta: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
            hasNextPage: boolean;
            hasPrevPage: boolean;
        };
        message: string;
        timestamp: string;
    }>;
    findOne(id: string): Promise<{
        success: boolean;
        data: {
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
            updatedAt: Date;
        };
        message: string;
    }>;
    update(id: string, dto: UpdateUserDto): Promise<{
        success: boolean;
        data: {
            id: string;
            employeeId: string;
            email: string;
            name: string;
            role: import(".prisma/client").$Enums.UserRole;
            status: import(".prisma/client").$Enums.UserStatus;
            department: string;
            updatedAt: Date;
        };
        message: string;
    }>;
    resetPassword(id: string, newPassword: string): Promise<{
        success: boolean;
        data: null;
        message: string;
    }>;
    deactivate(id: string): Promise<{
        success: boolean;
        data: null;
        message: string;
    }>;
}
