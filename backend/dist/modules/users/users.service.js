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
exports.UsersService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const bcrypt = require("bcrypt");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
let UsersService = class UsersService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async create(dto) {
        const existing = await this.prisma.user.findUnique({
            where: { email: dto.email.toLowerCase() },
        });
        if (existing) {
            throw new common_1.ConflictException(`Email '${dto.email}' is already registered.`);
        }
        const count = await this.prisma.user.count();
        const employeeId = `EMP-${String(count + 1).padStart(3, '0')}`;
        const passwordHash = await bcrypt.hash(dto.password, 12);
        const user = await this.prisma.user.create({
            data: {
                employeeId,
                name: dto.name,
                email: dto.email.toLowerCase(),
                phone: dto.phone,
                role: dto.role,
                department: dto.department,
                passwordHash,
            },
            select: {
                id: true,
                employeeId: true,
                name: true,
                email: true,
                phone: true,
                role: true,
                status: true,
                department: true,
                avatarColor: true,
                createdAt: true,
            },
        });
        return user;
    }
    async findAll(query) {
        const { page = 1, limit = 20, search, sortBy = 'createdAt', order = 'desc' } = query;
        const skip = (page - 1) * limit;
        const where = search
            ? {
                OR: [
                    { name: { contains: search, mode: 'insensitive' } },
                    { email: { contains: search, mode: 'insensitive' } },
                    { employeeId: { contains: search, mode: 'insensitive' } },
                    { department: { contains: search, mode: 'insensitive' } },
                ],
            }
            : {};
        const [users, total] = await Promise.all([
            this.prisma.user.findMany({
                where,
                skip,
                take: limit,
                orderBy: { [sortBy]: order },
                select: {
                    id: true,
                    employeeId: true,
                    name: true,
                    email: true,
                    phone: true,
                    role: true,
                    status: true,
                    department: true,
                    avatarColor: true,
                    lastLoginAt: true,
                    createdAt: true,
                },
            }),
            this.prisma.user.count({ where }),
        ]);
        return (0, pagination_dto_1.paginate)(users, total, page, limit);
    }
    async findOne(id) {
        const user = await this.prisma.user.findUnique({
            where: { id },
            select: {
                id: true,
                employeeId: true,
                name: true,
                email: true,
                phone: true,
                role: true,
                status: true,
                department: true,
                avatarUrl: true,
                avatarColor: true,
                lastLoginAt: true,
                createdAt: true,
                updatedAt: true,
            },
        });
        if (!user)
            throw new common_1.NotFoundException(`Employee with ID '${id}' not found.`);
        return user;
    }
    async update(id, dto) {
        await this.findOne(id);
        const user = await this.prisma.user.update({
            where: { id },
            data: {
                name: dto.name,
                phone: dto.phone,
                role: dto.role,
                department: dto.department,
                status: dto.status,
            },
            select: {
                id: true,
                employeeId: true,
                name: true,
                email: true,
                role: true,
                status: true,
                department: true,
                updatedAt: true,
            },
        });
        return user;
    }
    async resetPassword(id, newPassword) {
        await this.findOne(id);
        if (newPassword.length < 8) {
            throw new common_1.BadRequestException('Password must be at least 8 characters.');
        }
        const passwordHash = await bcrypt.hash(newPassword, 12);
        await this.prisma.user.update({
            where: { id },
            data: {
                passwordHash,
                failedLoginAttempts: 0,
                lockedUntil: null,
            },
        });
        await this.prisma.session.updateMany({
            where: { userId: id },
            data: { isRevoked: true },
        });
    }
    async deactivate(id) {
        await this.findOne(id);
        return this.prisma.user.update({
            where: { id },
            data: { status: 'INACTIVE' },
        });
    }
};
exports.UsersService = UsersService;
exports.UsersService = UsersService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], UsersService);
//# sourceMappingURL=users.service.js.map