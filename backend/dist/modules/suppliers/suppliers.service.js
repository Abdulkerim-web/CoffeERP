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
var SuppliersService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SuppliersService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const client_1 = require("@prisma/client");
const bcrypt = require("bcrypt");
let SuppliersService = SuppliersService_1 = class SuppliersService {
    constructor(prisma) {
        this.prisma = prisma;
        this.logger = new common_1.Logger(SuppliersService_1.name);
    }
    async create(dto) {
        const count = await this.prisma.supplier.count();
        const supplierId = `SUP-${String(count + 1).padStart(3, '0')}`;
        return this.prisma.supplier.create({ data: { supplierId, ...dto } });
    }
    async createWithAccount(dto) {
        this.logger.log(`createWithAccount: Starting supplier creation for '${dto.name}' (username: ${dto.username})`);
        const validationErrors = [];
        if (dto.createAccount && dto.username) {
            const normalizedUsername = dto.username.toLowerCase().trim();
            const existingUsername = await this.prisma.user.findUnique({
                where: { employeeId: normalizedUsername },
            });
            if (existingUsername) {
                validationErrors.push({
                    field: 'username',
                    message: `Username '${dto.username}' is already taken. Please choose a different username.`,
                });
            }
        }
        const existingUserEmail = await this.prisma.user.findFirst({
            where: { email: dto.email.toLowerCase().trim() },
        });
        if (existingUserEmail) {
            validationErrors.push({
                field: 'email',
                message: `Email '${dto.email}' is already registered to another user account.`,
            });
        }
        if (dto.tinNumber && dto.tinNumber.trim()) {
            const [existingSupplierTin, existingCustomerTin] = await Promise.all([
                this.prisma.supplier.findFirst({
                    where: { tinNumber: dto.tinNumber.trim() },
                    select: { name: true, supplierId: true, isActive: true },
                }),
                this.prisma.customer.findFirst({
                    where: { tinNumber: dto.tinNumber.trim() },
                    select: { name: true, customerId: true },
                }),
            ]);
            if (existingSupplierTin) {
                validationErrors.push({
                    field: 'tinNumber',
                    message: `TIN Number '${dto.tinNumber}' is already registered to supplier '${existingSupplierTin.name}' (${existingSupplierTin.supplierId})${!existingSupplierTin.isActive ? ' [inactive]' : ''}.`,
                });
            }
            if (existingCustomerTin) {
                validationErrors.push({
                    field: 'tinNumber',
                    message: `TIN Number '${dto.tinNumber}' is already registered to customer '${existingCustomerTin.name}' (${existingCustomerTin.customerId}).`,
                });
            }
        }
        if (dto.registrationNo && dto.registrationNo.trim()) {
            const existingRegistration = await this.prisma.supplier.findFirst({
                where: { registrationNo: dto.registrationNo.trim() },
                select: { name: true, supplierId: true, isActive: true },
            });
            if (existingRegistration) {
                validationErrors.push({
                    field: 'registrationNo',
                    message: `Registration Number '${dto.registrationNo}' is already registered to supplier '${existingRegistration.name}' (${existingRegistration.supplierId})${!existingRegistration.isActive ? ' [inactive]' : ''}.`,
                });
            }
        }
        if (dto.phone && dto.phone.trim()) {
            const normalizedPhone = dto.phone.trim();
            const [existingSupplierPhone, existingCustomerPhone] = await Promise.all([
                this.prisma.supplier.findFirst({
                    where: { phone: normalizedPhone },
                    select: { name: true, supplierId: true, isActive: true },
                }),
                this.prisma.customer.findFirst({
                    where: { phone: normalizedPhone },
                    select: { name: true, customerId: true },
                }),
            ]);
            if (existingSupplierPhone) {
                validationErrors.push({
                    field: 'phone',
                    message: `Phone Number '${dto.phone}' is already registered to supplier '${existingSupplierPhone.name}' (${existingSupplierPhone.supplierId})${!existingSupplierPhone.isActive ? ' [inactive]' : ''}.`,
                });
            }
            if (existingCustomerPhone) {
                validationErrors.push({
                    field: 'phone',
                    message: `Phone Number '${dto.phone}' is already registered to customer '${existingCustomerPhone.name}' (${existingCustomerPhone.customerId}).`,
                });
            }
        }
        if (validationErrors.length > 0) {
            this.logger.warn(`createWithAccount: Validation failed for '${dto.name}': ${JSON.stringify(validationErrors)}`);
            throw new common_1.ConflictException({
                message: validationErrors.map(e => e.message).join(' | '),
                errors: validationErrors,
            });
        }
        const count = await this.prisma.supplier.count();
        const supplierId = `SUP-${String(count + 1).padStart(3, '0')}`;
        const normalizedUsername = dto.username?.toLowerCase().trim();
        const employeeId = normalizedUsername || `sup-user-${String(count + 1).padStart(3, '0')}`;
        try {
            const result = await this.prisma.$transaction(async (tx) => {
                let userId = null;
                let accountCreated = false;
                if (dto.createAccount && dto.username && dto.password) {
                    this.logger.log(`createWithAccount: Creating user account for '${employeeId}'`);
                    const hashedPassword = await bcrypt.hash(dto.password, 12);
                    const user = await tx.user.create({
                        data: {
                            employeeId,
                            name: dto.name,
                            email: dto.email.toLowerCase().trim(),
                            phone: dto.phone?.trim() || '',
                            passwordHash: hashedPassword,
                            role: 'SUPPLIER',
                            status: 'ACTIVE',
                            department: 'Supplier',
                        },
                    });
                    userId = user.id;
                    accountCreated = true;
                    this.logger.log(`createWithAccount: User account created with id '${userId}'`);
                }
                this.logger.log(`createWithAccount: Creating supplier record '${supplierId}'`);
                const supplier = await tx.supplier.create({
                    data: {
                        supplierId,
                        name: dto.name,
                        contactPerson: dto.contactPerson,
                        email: dto.email.toLowerCase().trim(),
                        phone: dto.phone?.trim(),
                        address: dto.address,
                        region: dto.region,
                        taxId: dto.taxId,
                        tinNumber: dto.tinNumber?.trim(),
                        registrationNo: dto.registrationNo?.trim(),
                        businessType: dto.businessType,
                        bankName: dto.bankName,
                        bankAccountNo: dto.bankAccountNo,
                        rating: 0,
                        userId,
                        origins: dto.origins || [],
                        verificationStatus: 'PENDING',
                        notes: dto.notes,
                    },
                    include: {
                        user: {
                            select: {
                                id: true,
                                employeeId: true,
                                name: true,
                                email: true,
                                role: true,
                                status: true,
                                createdAt: true,
                            },
                        },
                    },
                });
                this.logger.log(`createWithAccount: Successfully created supplier '${supplierId}' with userId '${userId}'`);
                return {
                    ...supplier,
                    accountCreated,
                    portalUsername: accountCreated ? employeeId : null,
                    portalUrl: '/supplier-portal',
                };
            });
            return result;
        }
        catch (error) {
            if (error instanceof client_1.Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
                const fields = error.meta?.target || [];
                this.logger.error(`createWithAccount: Prisma unique constraint failed on fields: ${fields.join(', ')}`);
                const fieldLabel = fields.includes('tinNumber') ? 'TIN Number'
                    : fields.includes('registrationNo') ? 'Registration Number'
                        : fields.includes('phone') ? 'Phone Number'
                            : fields.includes('employeeId') ? 'Username'
                                : fields.includes('email') ? 'Email'
                                    : fields.join(', ');
                throw new common_1.ConflictException({
                    message: `${fieldLabel} is already in use by another record. Please use a different value.`,
                    errors: [{ field: fields[0], message: `${fieldLabel} already exists in the system.` }],
                });
            }
            if (error instanceof common_1.ConflictException || error instanceof common_1.BadRequestException) {
                throw error;
            }
            this.logger.error(`createWithAccount: Unexpected error creating supplier '${dto.name}'`, error instanceof Error ? error.stack : String(error));
            throw new common_1.InternalServerErrorException(`Failed to create supplier account. Please check inputs and try again.`);
        }
    }
    async findAll(query) {
        const { page = 1, limit = 20, search, sortBy = 'createdAt', order = 'desc' } = query;
        const skip = (page - 1) * limit;
        const where = {
            isActive: true,
            ...(search && {
                OR: [
                    { name: { contains: search, mode: 'insensitive' } },
                    { supplierId: { contains: search, mode: 'insensitive' } },
                    { region: { contains: search, mode: 'insensitive' } },
                ],
            }),
        };
        const [suppliers, total] = await Promise.all([
            this.prisma.supplier.findMany({ where, skip, take: limit, orderBy: { [sortBy]: order } }),
            this.prisma.supplier.count({ where }),
        ]);
        return (0, pagination_dto_1.paginate)(suppliers, total, page, limit);
    }
    async findOne(id) {
        const supplier = await this.prisma.supplier.findUnique({
            where: { id },
            include: {
                purchase_orders: { take: 5, orderBy: { createdAt: 'desc' } },
                receiving_records: { take: 5, orderBy: { createdAt: 'desc' } },
                user: { select: { id: true, email: true, status: true, lastLoginAt: true } },
                evaluations: { take: 5, orderBy: { evaluatedAt: 'desc' }, include: { evaluator: { select: { name: true } } } },
            },
        });
        if (!supplier)
            throw new common_1.NotFoundException(`Supplier '${id}' not found.`);
        return supplier;
    }
    async getComprehensiveProfile(id) {
        const supplier = await this.prisma.supplier.findUnique({
            where: { id },
            include: {
                user: { select: { id: true, email: true, status: true, lastLoginAt: true, createdAt: true } },
            },
        });
        if (!supplier)
            throw new common_1.NotFoundException(`Supplier '${id}' not found.`);
        const [purchaseRequests, purchaseOrders, receivingRecords, evaluations] = await Promise.all([
            this.prisma.purchaseRequest.findMany({
                where: { supplierId: id },
                orderBy: { createdAt: 'desc' },
                take: 50,
            }),
            this.prisma.purchaseOrder.findMany({
                where: { supplierId: id },
                include: { receiving_records: true },
                orderBy: { createdAt: 'desc' },
                take: 50,
            }),
            this.prisma.receivingRecord.findMany({
                where: { supplierId: id },
                include: {
                    quality_inspections: true,
                    purchase_orders: true,
                },
                orderBy: { receivedDate: 'desc' },
                take: 50,
            }),
            this.prisma.supplierEvaluation.findMany({
                where: { supplierId: id },
                include: {
                    evaluator: { select: { id: true, name: true, email: true } },
                    purchase_order: { select: { orderNo: true, createdAt: true } },
                    receiving_record: { select: { grnNo: true, receivedDate: true } },
                },
                orderBy: { evaluatedAt: 'desc' },
            }),
        ]);
        const totalOrderValue = purchaseOrders.reduce((sum, po) => sum + po.totalAmount, 0);
        const totalQuantityKg = purchaseOrders.reduce((sum, po) => sum + po.quantityKg, 0);
        const completedOrders = purchaseOrders.filter(po => po.status === 'COMPLETED' || po.status === 'RECEIVED').length;
        const stats = {
            totalPurchaseRequests: purchaseRequests.length,
            pendingRequests: purchaseRequests.filter(pr => pr.supplierStatus === 'PENDING').length,
            acceptedRequests: purchaseRequests.filter(pr => pr.supplierStatus === 'ACCEPTED').length,
            totalPurchaseOrders: purchaseOrders.length,
            completedOrders,
            totalOrderValue,
            totalQuantityKg: Math.round(totalQuantityKg),
            avgPricePerKg: totalQuantityKg > 0 ? Math.round((totalOrderValue / totalQuantityKg) * 100) / 100 : 0,
            totalDeliveries: receivingRecords.length,
            totalEvaluations: evaluations.length,
        };
        return {
            supplier,
            stats,
            purchaseRequests,
            purchaseOrders,
            receivingRecords,
            evaluations,
        };
    }
    async update(id, dto) {
        await this.findOne(id);
        return this.prisma.supplier.update({ where: { id }, data: dto });
    }
    async deactivate(id) {
        await this.findOne(id);
        return this.prisma.supplier.update({ where: { id }, data: { isActive: false } });
    }
    async getPerformance(id) {
        const supplier = await this.findOne(id);
        const [totalOrders, totalReceived, qualityInspections] = await Promise.all([
            this.prisma.purchaseOrder.count({ where: { supplierId: id } }),
            this.prisma.receivingRecord.count({ where: { supplierId: id } }),
            this.prisma.qualityInspection.findMany({
                where: { receiving_records: { supplierId: id } },
                select: { result: true },
            }),
        ]);
        const passed = qualityInspections.filter(q => q.result === 'PASSED').length;
        const passRate = qualityInspections.length > 0 ? (passed / qualityInspections.length) * 100 : 0;
        return {
            supplier: { id: supplier.id, name: supplier.name, supplierId: supplier.supplierId },
            totalOrders,
            totalDeliveries: totalReceived,
            qualityPassRate: Math.round(passRate),
            qualityInspections: qualityInspections.length,
            currentRating: supplier.rating,
        };
    }
    async getDetailedPerformance(id) {
        const supplier = await this.findOne(id);
        const orders = await this.prisma.purchaseOrder.findMany({
            where: { supplierId: id },
            include: { receiving_records: true },
        });
        const receivings = await this.prisma.receivingRecord.findMany({
            where: { supplierId: id },
            include: { quality_inspections: true, purchase_orders: true },
        });
        const onTimeDeliveries = receivings.filter(r => {
            if (!r.purchase_orders?.deliveryDate)
                return true;
            return new Date(r.receivedDate) <= new Date(r.purchase_orders.deliveryDate);
        }).length;
        const onTimeDeliveryPct = receivings.length > 0
            ? Math.round((onTimeDeliveries / receivings.length) * 100)
            : 0;
        const qualityInspections = receivings
            .map(r => r.quality_inspections)
            .filter((q) => q !== null);
        const passedInspections = qualityInspections.filter(q => q.result === 'PASSED').length;
        const qualityPassPct = qualityInspections.length > 0
            ? Math.round((passedInspections / qualityInspections.length) * 100)
            : 0;
        const totalOrderValue = orders.reduce((sum, o) => sum + o.totalAmount, 0);
        const totalQuantityKg = orders.reduce((sum, o) => sum + o.quantityKg, 0);
        const avgPricePerKg = totalQuantityKg > 0 ? totalOrderValue / totalQuantityKg : 0;
        const performanceScore = Math.round((onTimeDeliveryPct * 0.4) + (qualityPassPct * 0.4) + (supplier.rating * 20 * 0.2));
        await this.prisma.supplier.update({
            where: { id },
            data: {
                performanceScore,
                onTimeDeliveryPct,
                qualityPassPct,
                totalDeliveries: receivings.length,
                lastDeliveryDate: receivings.length > 0
                    ? receivings[0].receivedDate
                    : undefined,
            },
        });
        return {
            supplier: {
                id: supplier.id,
                name: supplier.name,
                supplierId: supplier.supplierId,
                rating: supplier.rating,
            },
            deliveryPerformance: {
                totalDeliveries: receivings.length,
                onTimeDeliveries,
                lateDeliveries: receivings.length - onTimeDeliveries,
                onTimeDeliveryPct,
            },
            qualityPerformance: {
                totalInspections: qualityInspections.length,
                passed: passedInspections,
                failed: qualityInspections.length - passedInspections,
                qualityPassPct,
            },
            commercialPerformance: {
                totalOrders: orders.length,
                totalOrderValue,
                totalQuantityKg: Math.round(totalQuantityKg),
                avgPricePerKg: Math.round(avgPricePerKg * 100) / 100,
            },
            overallPerformance: {
                performanceScore,
                rating: supplier.rating,
            },
        };
    }
    async compareSuppliers(supplierIds) {
        const comparisons = await Promise.all(supplierIds.map(id => this.getDetailedPerformance(id)));
        return comparisons;
    }
};
exports.SuppliersService = SuppliersService;
exports.SuppliersService = SuppliersService = SuppliersService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], SuppliersService);
//# sourceMappingURL=suppliers.service.js.map