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
exports.PortalAdminService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const bcrypt = require("bcrypt");
let PortalAdminService = class PortalAdminService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async listCustomersWithPortalStatus(search) {
        const customers = await this.prisma.customer.findMany({
            where: {
                isActive: true,
                ...(search
                    ? {
                        OR: [
                            { name: { contains: search, mode: 'insensitive' } },
                            { customerId: { contains: search, mode: 'insensitive' } },
                            { email: { contains: search, mode: 'insensitive' } },
                        ],
                    }
                    : {}),
            },
            select: {
                id: true,
                customerId: true,
                name: true,
                businessType: true,
                email: true,
                phone: true,
                city: true,
                portalIsActive: true,
                portal_users: {
                    where: { status: 'ACTIVE' },
                    select: { id: true, name: true, email: true, role: true, status: true, lastLoginAt: true },
                },
            },
            orderBy: { name: 'asc' },
        });
        return customers.map((c) => ({
            ...c,
            portalUserCount: c.portal_users.length,
        }));
    }
    async togglePortalAccess(customerId, dto) {
        const customer = await this.prisma.customer.findUnique({ where: { id: customerId } });
        if (!customer)
            throw new common_1.NotFoundException('Customer not found.');
        await this.prisma.customer.update({
            where: { id: customerId },
            data: { portalIsActive: dto.portalIsActive },
        });
        if (!dto.portalIsActive) {
            await this.prisma.user.updateMany({
                where: { portal_customer_id: customerId, role: 'CUSTOMER' },
                data: { status: 'INACTIVE' },
            });
        }
        else {
            await this.prisma.user.updateMany({
                where: { portal_customer_id: customerId, role: 'CUSTOMER', status: 'INACTIVE' },
                data: { status: 'ACTIVE' },
            });
        }
        return { customerId, portalIsActive: dto.portalIsActive };
    }
    async createPortalUser(customerId, dto) {
        const customer = await this.prisma.customer.findUnique({ where: { id: customerId } });
        if (!customer)
            throw new common_1.NotFoundException('Customer not found.');
        if (!customer.portalIsActive) {
            throw new common_1.BadRequestException('Portal access is not enabled for this customer. Enable portal access first.');
        }
        const existing = await this.prisma.user.findUnique({
            where: { email: dto.email.toLowerCase() },
        });
        if (existing)
            throw new common_1.ConflictException('A user with this email already exists.');
        const count = await this.prisma.user.count({ where: { role: 'CUSTOMER' } });
        const employeeId = `PORTAL-${String(count + 1).padStart(3, '0')}`;
        const passwordHash = await bcrypt.hash(dto.password, 12);
        const user = await this.prisma.user.create({
            data: {
                employeeId,
                name: dto.name,
                email: dto.email.toLowerCase(),
                phone: dto.phone,
                role: 'CUSTOMER',
                passwordHash,
                portal_customer_id: customerId,
                status: 'ACTIVE',
            },
            select: {
                id: true,
                employeeId: true,
                name: true,
                email: true,
                phone: true,
                role: true,
                status: true,
                createdAt: true,
                portal_customer_id: true,
            },
        });
        return user;
    }
    async listPortalUsers(customerId) {
        const customer = await this.prisma.customer.findUnique({ where: { id: customerId } });
        if (!customer)
            throw new common_1.NotFoundException('Customer not found.');
        return this.prisma.user.findMany({
            where: { portal_customer_id: customerId, role: 'CUSTOMER' },
            select: {
                id: true,
                employeeId: true,
                name: true,
                email: true,
                phone: true,
                role: true,
                status: true,
                lastLoginAt: true,
                createdAt: true,
            },
            orderBy: { createdAt: 'desc' },
        });
    }
    async resetPortalUserPassword(userId, newPassword) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
        });
        if (!user || user.role !== 'CUSTOMER') {
            throw new common_1.NotFoundException('Portal user not found.');
        }
        const passwordHash = await bcrypt.hash(newPassword, 12);
        await this.prisma.user.update({
            where: { id: userId },
            data: { passwordHash },
        });
        await this.prisma.session.updateMany({
            where: { userId },
            data: { isRevoked: true },
        });
    }
    async deactivatePortalUser(userId) {
        const user = await this.prisma.user.findUnique({ where: { id: userId } });
        if (!user || user.role !== 'CUSTOMER') {
            throw new common_1.NotFoundException('Portal user not found.');
        }
        await this.prisma.user.update({
            where: { id: userId },
            data: { status: 'INACTIVE' },
        });
        await this.prisma.session.updateMany({
            where: { userId },
            data: { isRevoked: true },
        });
    }
    async listPrices(originId) {
        return this.prisma.portalPriceList.findMany({
            where: {
                ...(originId ? { originId } : {}),
            },
            include: {
                coffee_origins: {
                    select: { id: true, name: true, portalDisplayName: true, region: true, isPortalVisible: true },
                },
            },
            orderBy: [{ originId: 'asc' }, { productCategory: 'asc' }, { roastLevel: 'asc' }],
        });
    }
    async createPrice(dto) {
        const origin = await this.prisma.coffeeOrigin.findUnique({ where: { id: dto.originId } });
        if (!origin)
            throw new common_1.NotFoundException('Coffee origin not found.');
        if (dto.productCategory === 'RAW') {
            if (dto.roastLevel || dto.productForm || dto.packagingTier) {
                throw new common_1.BadRequestException('RAW (Green Coffee) prices must not specify roastLevel, productForm, or packagingTier.');
            }
        }
        else if (dto.productCategory === 'ROASTED') {
            if (!dto.roastLevel || !dto.productForm || !dto.packagingTier) {
                throw new common_1.BadRequestException('ROASTED coffee prices require roastLevel, productForm, and packagingTier.');
            }
        }
        const roastLevel = dto.productCategory === 'RAW' ? null : dto.roastLevel;
        const productForm = dto.productCategory === 'RAW' ? null : dto.productForm;
        const packagingTier = dto.productCategory === 'RAW' ? null : dto.packagingTier;
        const effectiveFrom = dto.effectiveFrom ? new Date(dto.effectiveFrom) : new Date();
        const isActive = dto.isActive ?? true;
        const existing = await this.prisma.portalPriceList.findFirst({
            where: {
                originId: dto.originId,
                productCategory: dto.productCategory,
                roastLevel,
                productForm,
                packagingTier,
            },
        });
        if (existing) {
            if (existing.isActive && existing.effectiveTo === null) {
                throw new common_1.ConflictException('An active price already exists for this exact product configuration. Edit the existing price instead.');
            }
            if (isActive && !origin.isPortalVisible) {
                await this.prisma.coffeeOrigin.update({
                    where: { id: dto.originId },
                    data: { isPortalVisible: true },
                });
            }
            return this.prisma.portalPriceList.update({
                where: { id: existing.id },
                data: {
                    pricePerKg: Number(dto.pricePerKg.toFixed(2)),
                    isActive,
                    effectiveFrom,
                    effectiveTo: isActive ? null : new Date(),
                },
                include: {
                    coffee_origins: { select: { id: true, name: true, portalDisplayName: true, region: true, isPortalVisible: true } },
                },
            });
        }
        if (isActive && !origin.isPortalVisible) {
            await this.prisma.coffeeOrigin.update({
                where: { id: dto.originId },
                data: { isPortalVisible: true },
            });
        }
        return this.prisma.portalPriceList.create({
            data: {
                originId: dto.originId,
                productCategory: dto.productCategory,
                roastLevel,
                productForm,
                packagingTier,
                pricePerKg: Number(dto.pricePerKg.toFixed(2)),
                isActive,
                effectiveFrom,
                effectiveTo: isActive ? null : new Date(),
            },
            include: {
                coffee_origins: { select: { id: true, name: true, portalDisplayName: true, region: true, isPortalVisible: true } },
            },
        });
    }
    async updatePrice(id, dto) {
        const price = await this.prisma.portalPriceList.findUnique({
            where: { id },
            include: { coffee_origins: { select: { isPortalVisible: true } } },
        });
        if (!price)
            throw new common_1.NotFoundException('Price not found.');
        if (dto.isActive === true && !price.coffee_origins?.isPortalVisible) {
            await this.prisma.coffeeOrigin.update({
                where: { id: price.originId },
                data: { isPortalVisible: true },
            });
        }
        return this.prisma.portalPriceList.update({
            where: { id },
            data: {
                ...(dto.pricePerKg !== undefined ? { pricePerKg: Number(dto.pricePerKg.toFixed(2)) } : {}),
                ...(dto.isActive !== undefined
                    ? {
                        isActive: dto.isActive,
                        effectiveTo: dto.isActive ? null : new Date(),
                    }
                    : {}),
                ...(dto.effectiveFrom !== undefined ? { effectiveFrom: new Date(dto.effectiveFrom) } : {}),
            },
            include: {
                coffee_origins: { select: { id: true, name: true, portalDisplayName: true, region: true, isPortalVisible: true } },
            },
        });
    }
    async getPricingCoverage() {
        const ROASTS = ['LIGHT', 'MEDIUM', 'MEDIUM_DARK', 'DARK'];
        const FORMS = ['WHOLE_BEAN', 'GROUND'];
        const TIERS = ['BRANDED', 'TRANSPARENT'];
        const origins = await this.prisma.coffeeOrigin.findMany({
            where: { isActive: true },
            select: {
                id: true,
                name: true,
                portalDisplayName: true,
                region: true,
                isPortalVisible: true,
                portal_price_lists: {
                    where: { isActive: true, effectiveTo: null },
                    select: {
                        id: true,
                        productCategory: true,
                        roastLevel: true,
                        productForm: true,
                        packagingTier: true,
                        pricePerKg: true,
                    },
                },
            },
            orderBy: { name: 'asc' },
        });
        return origins.map((o) => {
            const rawPrice = o.portal_price_lists.find((p) => p.productCategory === 'RAW') ?? null;
            const roastedPrices = o.portal_price_lists.filter((p) => p.productCategory === 'ROASTED');
            const missingRoasted = [];
            for (const r of ROASTS) {
                for (const f of FORMS) {
                    for (const t of TIERS) {
                        const exists = roastedPrices.some((p) => p.roastLevel === r && p.productForm === f && p.packagingTier === t);
                        if (!exists) {
                            missingRoasted.push({ roastLevel: r, productForm: f, packagingTier: t });
                        }
                    }
                }
            }
            return {
                originId: o.id,
                name: o.name,
                portalDisplayName: o.portalDisplayName,
                region: o.region,
                isPortalVisible: o.isPortalVisible,
                hasRawPrice: Boolean(rawPrice),
                rawPricePerKg: rawPrice?.pricePerKg ?? null,
                roastedConfiguredCount: roastedPrices.length,
                roastedTotalCombinations: ROASTS.length * FORMS.length * TIERS.length,
                missingRoasted,
            };
        });
    }
    async deactivatePrice(id) {
        const price = await this.prisma.portalPriceList.findUnique({ where: { id } });
        if (!price)
            throw new common_1.NotFoundException('Price not found.');
        return this.prisma.portalPriceList.update({
            where: { id },
            data: { isActive: false, effectiveTo: new Date() },
        });
    }
    async listOrigins() {
        return this.prisma.coffeeOrigin.findMany({
            where: { isActive: true },
            select: {
                id: true,
                name: true,
                portalDisplayName: true,
                region: true,
                isPortalVisible: true,
                isActive: true,
                portal_price_lists: {
                    where: { isActive: true, effectiveTo: null },
                    select: { id: true, productCategory: true, pricePerKg: true, roastLevel: true },
                },
            },
            orderBy: { name: 'asc' },
        });
    }
    async toggleOriginVisibility(originId, isPortalVisible) {
        const origin = await this.prisma.coffeeOrigin.findUnique({ where: { id: originId } });
        if (!origin)
            throw new common_1.NotFoundException('Coffee origin not found.');
        return this.prisma.coffeeOrigin.update({
            where: { id: originId },
            data: { isPortalVisible },
            select: { id: true, name: true, portalDisplayName: true, isPortalVisible: true },
        });
    }
    async updateOriginDisplayName(originId, portalDisplayName) {
        const origin = await this.prisma.coffeeOrigin.findUnique({ where: { id: originId } });
        if (!origin)
            throw new common_1.NotFoundException('Coffee origin not found.');
        return this.prisma.coffeeOrigin.update({
            where: { id: originId },
            data: { portalDisplayName },
            select: { id: true, name: true, portalDisplayName: true, isPortalVisible: true },
        });
    }
};
exports.PortalAdminService = PortalAdminService;
exports.PortalAdminService = PortalAdminService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], PortalAdminService);
//# sourceMappingURL=portal-admin.service.js.map