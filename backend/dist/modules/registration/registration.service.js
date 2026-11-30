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
exports.RegistrationService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const bcrypt = require("bcrypt");
const crypto = require("crypto");
let RegistrationService = class RegistrationService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async submitApplication(dto) {
        if (dto.password !== dto.confirmPassword) {
            throw new common_1.BadRequestException('Passwords do not match.');
        }
        const email = dto.email.toLowerCase().trim();
        const existingUser = await this.prisma.user.findUnique({ where: { email } });
        if (existingUser) {
            throw new common_1.ConflictException('An account with this email already exists.');
        }
        const existingAppByEmail = await this.prisma.customerRegistrationApplication.findFirst({
            where: {
                email,
                status: { in: ['PENDING', 'APPROVED'] },
            },
        });
        if (existingAppByEmail) {
            throw new common_1.ConflictException(existingAppByEmail.status === 'PENDING'
                ? 'A registration application with this email is already pending review.'
                : 'An approved registration already exists for this email.');
        }
        if (dto.tinNumber) {
            const existingCustomerTin = await this.prisma.customer.findFirst({
                where: { tinNumber: dto.tinNumber, isActive: true },
            });
            if (existingCustomerTin) {
                throw new common_1.ConflictException('A business with this TIN number is already registered.');
            }
            const existingAppTin = await this.prisma.customerRegistrationApplication.findFirst({
                where: {
                    tinNumber: dto.tinNumber,
                    status: { in: ['PENDING', 'APPROVED'] },
                },
            });
            if (existingAppTin) {
                throw new common_1.ConflictException('A registration application with this TIN number already exists.');
            }
        }
        const passwordHash = await bcrypt.hash(dto.password, 12);
        const referenceNo = await this.generateReferenceNo();
        const statusToken = crypto.randomUUID();
        let salesRepresentativeId = null;
        let salesRepCodeEntered = null;
        if (dto.salesRepCode) {
            const normalizedCode = dto.salesRepCode.trim().toUpperCase();
            const rep = await this.prisma.salesRepresentative.findUnique({
                where: { repCode: normalizedCode },
                select: { id: true, repCode: true, status: true },
            });
            if (!rep) {
                throw new common_1.BadRequestException(`Sales Representative ID '${normalizedCode}' does not exist.`);
            }
            if (rep.status !== 'ACTIVE') {
                throw new common_1.BadRequestException(`Sales Representative '${normalizedCode}' is currently inactive.`);
            }
            salesRepresentativeId = rep.id;
            salesRepCodeEntered = rep.repCode;
        }
        const application = await this.prisma.customerRegistrationApplication.create({
            data: {
                referenceNo,
                status: 'PENDING',
                statusToken,
                businessName: dto.businessName,
                businessType: dto.businessType,
                tinNumber: dto.tinNumber ?? null,
                address: dto.address,
                city: dto.city,
                contactName: dto.contactName,
                email,
                phone: dto.phone,
                alternatePhone: dto.alternatePhone ?? null,
                passwordHash,
                message: dto.message ?? null,
                salesRepresentativeId,
                salesRepCodeEntered,
            },
            select: {
                id: true,
                referenceNo: true,
                status: true,
                statusToken: true,
                businessName: true,
                contactName: true,
                salesRepCodeEntered: true,
                submittedAt: true,
            },
        });
        const managers = await this.prisma.user.findMany({
            where: {
                role: { in: ['GENERAL_MANAGER', 'OPERATIONS_MANAGER'] },
                status: 'ACTIVE',
            },
            select: { id: true },
        });
        if (managers.length > 0) {
            await this.prisma.notification.createMany({
                data: managers.map((m) => ({
                    userId: m.id,
                    type: 'APPROVAL',
                    title: 'New Customer Registration Request',
                    message: `${dto.businessName} (${dto.contactName}) submitted a customer registration (${referenceNo}) awaiting review.`,
                    entityType: 'CUSTOMER_REGISTRATION',
                    entityId: application.id,
                })),
            });
        }
        return application;
    }
    async getPublicStatus(referenceNo, token, email) {
        if (!referenceNo) {
            throw new common_1.BadRequestException('Registration reference number is required.');
        }
        if (!token && !email) {
            throw new common_1.ForbiddenException('Verification token or email is required to view application status.');
        }
        const app = await this.prisma.customerRegistrationApplication.findUnique({
            where: { referenceNo: referenceNo.trim() },
            select: {
                referenceNo: true,
                status: true,
                statusToken: true,
                email: true,
                businessName: true,
                contactName: true,
                submittedAt: true,
                reviewedAt: true,
            },
        });
        if (!app) {
            throw new common_1.NotFoundException('Registration application not found.');
        }
        const tokenMatches = Boolean(token && app.statusToken === token.trim());
        const emailMatches = Boolean(email && app.email.toLowerCase() === email.toLowerCase().trim());
        if (!tokenMatches && !emailMatches) {
            throw new common_1.ForbiddenException('Invalid verification credentials for this registration.');
        }
        return {
            referenceNo: app.referenceNo,
            status: app.status,
            businessName: app.businessName,
            contactName: app.contactName,
            submittedAt: app.submittedAt,
            reviewedAt: app.reviewedAt,
        };
    }
    async listApplications(status, search) {
        const where = {};
        if (status && ['PENDING', 'APPROVED', 'DENIED'].includes(status)) {
            where.status = status;
        }
        if (search && search.trim()) {
            const q = search.trim();
            where.OR = [
                { businessName: { contains: q, mode: 'insensitive' } },
                { contactName: { contains: q, mode: 'insensitive' } },
                { email: { contains: q, mode: 'insensitive' } },
                { referenceNo: { contains: q, mode: 'insensitive' } },
            ];
        }
        const items = await this.prisma.customerRegistrationApplication.findMany({
            where,
            select: {
                id: true,
                referenceNo: true,
                status: true,
                businessName: true,
                businessType: true,
                tinNumber: true,
                address: true,
                city: true,
                contactName: true,
                email: true,
                phone: true,
                alternatePhone: true,
                message: true,
                submittedAt: true,
                reviewedAt: true,
                reviewNotes: true,
                customerId: true,
                userId: true,
                salesRepresentativeId: true,
                salesRepCodeEntered: true,
                sales_representative: { select: { id: true, repCode: true, fullName: true, status: true } },
                reviewed_by: { select: { id: true, name: true, email: true } },
            },
            orderBy: [{ submittedAt: 'desc' }],
        });
        items.sort((a, b) => {
            if (a.status === 'PENDING' && b.status !== 'PENDING')
                return -1;
            if (a.status !== 'PENDING' && b.status === 'PENDING')
                return 1;
            return new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime();
        });
        return items;
    }
    async getPendingCount() {
        const count = await this.prisma.customerRegistrationApplication.count({
            where: { status: 'PENDING' },
        });
        return { count };
    }
    async getApplicationById(id) {
        const app = await this.prisma.customerRegistrationApplication.findUnique({
            where: { id },
            select: {
                id: true,
                referenceNo: true,
                status: true,
                businessName: true,
                businessType: true,
                tinNumber: true,
                address: true,
                city: true,
                contactName: true,
                email: true,
                phone: true,
                alternatePhone: true,
                message: true,
                submittedAt: true,
                reviewedAt: true,
                reviewNotes: true,
                customerId: true,
                userId: true,
                salesRepresentativeId: true,
                salesRepCodeEntered: true,
                sales_representative: { select: { id: true, repCode: true, fullName: true, status: true } },
                reviewed_by: { select: { id: true, name: true, email: true } },
                customer: { select: { id: true, customerId: true, name: true, portalIsActive: true } },
            },
        });
        if (!app) {
            throw new common_1.NotFoundException('Registration application not found.');
        }
        return app;
    }
    async approveApplication(id, managerUserId, dto) {
        return this.prisma.$transaction(async (tx) => {
            const app = await tx.customerRegistrationApplication.findUnique({
                where: { id },
            });
            if (!app) {
                throw new common_1.NotFoundException('Registration application not found.');
            }
            if (app.status === 'APPROVED') {
                return {
                    alreadyApproved: true,
                    id: app.id,
                    referenceNo: app.referenceNo,
                    status: app.status,
                    customerId: app.customerId,
                    userId: app.userId,
                };
            }
            if (app.status === 'DENIED') {
                throw new common_1.BadRequestException('Cannot approve an application that has already been denied.');
            }
            const email = app.email.toLowerCase();
            const existingUser = await tx.user.findUnique({ where: { email } });
            if (existingUser && existingUser.role !== 'CUSTOMER') {
                throw new common_1.ConflictException('An internal ERP staff user already uses this email.');
            }
            let customer = await tx.customer.findFirst({
                where: {
                    isActive: true,
                    OR: [
                        { email: { equals: email, mode: 'insensitive' } },
                        { phone: app.phone },
                        ...(app.tinNumber ? [{ tinNumber: app.tinNumber }] : []),
                    ],
                },
            });
            if (customer) {
                customer = await tx.customer.update({
                    where: { id: customer.id },
                    data: {
                        portalIsActive: true,
                        email: customer.email ?? email,
                        contactPerson: customer.contactPerson ?? app.contactName,
                        ...(customer.salesRepresentativeId === null && app.salesRepresentativeId
                            ? { salesRepresentativeId: app.salesRepresentativeId }
                            : {}),
                    },
                });
            }
            else {
                const lastCustomer = await tx.customer.findFirst({
                    orderBy: { createdAt: 'desc' },
                    select: { customerId: true },
                });
                let nextNum = 1;
                if (lastCustomer?.customerId) {
                    const match = lastCustomer.customerId.match(/\d+/);
                    if (match)
                        nextNum = parseInt(match[0], 10) + 1;
                }
                let customerNo = `CUST-${String(nextNum).padStart(3, '0')}`;
                while (await tx.customer.findUnique({ where: { customerId: customerNo } })) {
                    nextNum++;
                    customerNo = `CUST-${String(nextNum).padStart(3, '0')}`;
                }
                customer = await tx.customer.create({
                    data: {
                        customerId: customerNo,
                        name: app.businessName,
                        businessType: app.businessType,
                        tinNumber: app.tinNumber,
                        address: app.address,
                        city: app.city,
                        contactPerson: app.contactName,
                        email,
                        phone: app.phone,
                        creditLimit: 0,
                        paymentTermsDays: 30,
                        creditStatus: 'GOOD_STANDING',
                        isActive: true,
                        portalIsActive: true,
                        salesRepresentativeId: app.salesRepresentativeId ?? null,
                        notes: app.message ? `Self-registered (${app.referenceNo}): ${app.message}` : `Self-registered (${app.referenceNo})`,
                    },
                });
            }
            let user = existingUser;
            if (user) {
                user = await tx.user.update({
                    where: { id: user.id },
                    data: {
                        name: app.contactName,
                        phone: app.phone,
                        passwordHash: app.passwordHash,
                        status: 'ACTIVE',
                        portal_customer_id: customer.id,
                    },
                });
            }
            else {
                const portalCount = await tx.user.count({ where: { role: 'CUSTOMER' } });
                let nextEmp = portalCount + 1;
                let employeeId = `PORTAL-${String(nextEmp).padStart(3, '0')}`;
                while (await tx.user.findUnique({ where: { employeeId } })) {
                    nextEmp++;
                    employeeId = `PORTAL-${String(nextEmp).padStart(3, '0')}`;
                }
                user = await tx.user.create({
                    data: {
                        employeeId,
                        name: app.contactName,
                        email,
                        phone: app.phone,
                        role: 'CUSTOMER',
                        status: 'ACTIVE',
                        department: 'Customer Portal',
                        passwordHash: app.passwordHash,
                        portal_customer_id: customer.id,
                    },
                });
            }
            const updated = await tx.customerRegistrationApplication.update({
                where: { id },
                data: {
                    status: 'APPROVED',
                    reviewedAt: new Date(),
                    reviewedById: managerUserId,
                    reviewNotes: dto.notes ?? null,
                    customerId: customer.id,
                    userId: user.id,
                },
                select: {
                    id: true,
                    referenceNo: true,
                    status: true,
                    reviewedAt: true,
                    customerId: true,
                    userId: true,
                },
            });
            await tx.auditLog.create({
                data: {
                    userId: managerUserId,
                    action: 'APPROVE',
                    entityType: 'CUSTOMER_REGISTRATION',
                    entityId: app.id,
                    entityNo: app.referenceNo,
                    notes: `Approved customer registration for ${app.businessName} -> Customer ${customer.customerId}`,
                },
            });
            return updated;
        }, { maxWait: 10000, timeout: 15000 });
    }
    async denyApplication(id, managerUserId, dto) {
        return this.prisma.$transaction(async (tx) => {
            const app = await tx.customerRegistrationApplication.findUnique({
                where: { id },
            });
            if (!app) {
                throw new common_1.NotFoundException('Registration application not found.');
            }
            if (app.status === 'DENIED') {
                return {
                    alreadyDenied: true,
                    id: app.id,
                    referenceNo: app.referenceNo,
                    status: app.status,
                };
            }
            if (app.status === 'APPROVED') {
                throw new common_1.BadRequestException('Cannot deny an application that has already been approved.');
            }
            if (app.userId) {
                await tx.user.update({
                    where: { id: app.userId },
                    data: { status: 'INACTIVE' },
                });
                await tx.session.updateMany({
                    where: { userId: app.userId },
                    data: { isRevoked: true },
                });
            }
            const updated = await tx.customerRegistrationApplication.update({
                where: { id },
                data: {
                    status: 'DENIED',
                    reviewedAt: new Date(),
                    reviewedById: managerUserId,
                    reviewNotes: dto.notes ?? null,
                },
                select: {
                    id: true,
                    referenceNo: true,
                    status: true,
                    reviewedAt: true,
                },
            });
            await tx.auditLog.create({
                data: {
                    userId: managerUserId,
                    action: 'REJECT',
                    entityType: 'CUSTOMER_REGISTRATION',
                    entityId: app.id,
                    entityNo: app.referenceNo,
                    notes: `Denied customer registration for ${app.businessName}`,
                },
            });
            return updated;
        }, { maxWait: 10000, timeout: 15000 });
    }
    async generateReferenceNo() {
        const year = new Date().getFullYear();
        const count = await this.prisma.customerRegistrationApplication.count();
        let seq = count + 1;
        let ref = `REG-${year}-${String(seq).padStart(4, '0')}`;
        while (await this.prisma.customerRegistrationApplication.findUnique({ where: { referenceNo: ref } })) {
            seq++;
            ref = `REG-${year}-${String(seq).padStart(4, '0')}`;
        }
        return ref;
    }
};
exports.RegistrationService = RegistrationService;
exports.RegistrationService = RegistrationService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], RegistrationService);
//# sourceMappingURL=registration.service.js.map