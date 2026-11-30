"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const common_1 = require("@nestjs/common");
const quality_service_1 = require("./quality.service");
const prisma_service_1 = require("../../prisma/prisma.service");
describe('QualityService - Inspection Workflow & Auto-population', () => {
    let service;
    let prisma;
    const mockPrismaService = {
        receivingRecord: {
            findUnique: jest.fn(),
            findMany: jest.fn(),
            update: jest.fn(),
            count: jest.fn(),
        },
        qualityInspection: {
            findUnique: jest.fn(),
            findMany: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
            count: jest.fn(),
            groupBy: jest.fn(),
        },
        coffeeOrigin: {
            findUnique: jest.fn(),
        },
        notification: {
            create: jest.fn(),
        },
        user: {
            findMany: jest.fn(),
        },
        supplierQualityMetric: {
            findUnique: jest.fn(),
            upsert: jest.fn(),
        },
        $transaction: jest.fn(),
    };
    beforeEach(async () => {
        const module = await testing_1.Test.createTestingModule({
            providers: [
                quality_service_1.QualityService,
                {
                    provide: prisma_service_1.PrismaService,
                    useValue: mockPrismaService,
                },
            ],
        }).compile();
        service = module.get(quality_service_1.QualityService);
        prisma = module.get(prisma_service_1.PrismaService);
        jest.spyOn(service, 'notifyRoles').mockResolvedValue(undefined);
        jest.spyOn(service, 'updateSupplierQualityMetrics').mockResolvedValue(undefined);
    });
    afterEach(() => {
        jest.clearAllMocks();
    });
    describe('createInspection() - Authoritative Data Linking', () => {
        it('should automatically populate origin from receiving record originId', async () => {
            mockPrismaService.receivingRecord.findUnique.mockResolvedValue({
                id: 'rec1',
                grnNo: 'GRN-2026-001',
                status: 'HOLDING',
                originId: 'origin-yirgacheffe',
                coffee_origins: { id: 'origin-yirgacheffe', name: 'Yirgacheffe' },
                suppliers: { id: 'sup1', name: 'Yirga Coop' },
                purchase_orders: null,
                quality_inspections: null,
            });
            mockPrismaService.coffeeOrigin.findUnique.mockResolvedValue({
                id: 'origin-yirgacheffe',
                name: 'Yirgacheffe Grade 1',
            });
            mockPrismaService.qualityInspection.count.mockResolvedValue(3);
            mockPrismaService.qualityInspection.create.mockResolvedValue({
                id: 'qc1',
                inspectionNo: 'QC-2026-004',
                originId: 'origin-yirgacheffe',
                receivingRecordId: 'rec1',
            });
            const result = await service.createInspection({
                receivingRecordId: 'rec1',
                sampleWeightGrams: 350,
                primaryDefects: 0,
                secondaryDefects: 2,
                moisturePercent: 11.2,
                colorRating: 'BLUISH_GREEN',
                smellRating: 'CLEAN_FRESH',
                foreignMatter: false,
            }, 'inspector-1');
            expect(result).toBeDefined();
            expect(mockPrismaService.qualityInspection.create).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({
                    originId: 'origin-yirgacheffe',
                    receivingRecordId: 'rec1',
                    sampleWeightG: 350,
                }),
            }));
        });
        it('should derive authoritative origin from PO purchase request if receiving originId is missing', async () => {
            mockPrismaService.receivingRecord.findUnique.mockResolvedValue({
                id: 'rec2',
                grnNo: 'GRN-2026-002',
                status: 'PENDING',
                originId: null,
                coffee_origins: null,
                suppliers: { id: 'sup1', name: 'Sidama Union' },
                purchase_orders: {
                    purchase_requests: {
                        originId: 'origin-sidama',
                        coffee_origins: { id: 'origin-sidama', name: 'Sidama Grade 2' },
                    },
                },
                quality_inspections: null,
            });
            mockPrismaService.coffeeOrigin.findUnique.mockResolvedValue({
                id: 'origin-sidama',
                name: 'Sidama Grade 2',
            });
            mockPrismaService.qualityInspection.count.mockResolvedValue(4);
            mockPrismaService.qualityInspection.create.mockResolvedValue({
                id: 'qc2',
                inspectionNo: 'QC-2026-005',
                originId: 'origin-sidama',
                receivingRecordId: 'rec2',
            });
            const result = await service.createInspection({
                receivingRecordId: 'rec2',
                sampleWeightG: 350,
                primaryDefects: 1,
                secondaryDefects: 3,
                moisturePercent: 11.5,
                colorRating: 'GREEN',
                smellRating: 'CLEAN_FRESH',
                foreignMatter: false,
            }, 'inspector-1');
            expect(result).toBeDefined();
            expect(mockPrismaService.qualityInspection.create).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({
                    originId: 'origin-sidama',
                }),
            }));
        });
        it('should fail with BadRequestException if authoritative origin cannot be determined', async () => {
            mockPrismaService.receivingRecord.findUnique.mockResolvedValue({
                id: 'rec3',
                grnNo: 'GRN-2026-003',
                status: 'HOLDING',
                originId: null,
                coffee_origins: null,
                suppliers: { id: 'sup1', name: 'Unknown' },
                purchase_orders: null,
                quality_inspections: null,
            });
            await expect(service.createInspection({
                receivingRecordId: 'rec3',
                sampleWeightG: 350,
            }, 'inspector-1')).rejects.toThrow(common_1.BadRequestException);
        });
        it('should reject inspection creation if receiving record is not in HOLDING or PENDING', async () => {
            mockPrismaService.receivingRecord.findUnique.mockResolvedValue({
                id: 'rec4',
                grnNo: 'GRN-2026-004',
                status: 'ACCEPTED',
                originId: 'origin1',
                quality_inspections: null,
            });
            await expect(service.createInspection({ receivingRecordId: 'rec4', sampleWeightG: 350 }, 'inspector-1')).rejects.toThrow(common_1.BadRequestException);
        });
    });
    describe('passInspection() - Storekeeper Hand-off', () => {
        it('should transition GRN to AWAITING_ACCEPTANCE upon passing QC', async () => {
            mockPrismaService.qualityInspection.findUnique.mockResolvedValue({
                id: 'qc1',
                result: 'PENDING',
                receivingRecordId: 'rec1',
                receiving_records: {
                    id: 'rec1',
                    grnNo: 'GRN-2026-001',
                    netWeightKg: 5000,
                    supplierId: 'sup1',
                    suppliers: { name: 'Test Supplier' },
                },
                coffee_origins: { name: 'Yirgacheffe' },
                moisturePercent: 11.2,
                primaryDefects: 0,
                secondaryDefects: 2,
                colorRating: 'BLUISH_GREEN',
                smellRating: 'CLEAN_FRESH',
                foreignMatter: false,
            });
            mockPrismaService.qualityInspection.update.mockResolvedValue({
                id: 'qc1',
                result: 'PASSED',
                grade: 'GRADE_1',
                acceptedQuantityKg: 5000,
                rejectedQuantityKg: 0,
            });
            mockPrismaService.receivingRecord.update.mockResolvedValue({
                id: 'rec1',
                status: 'AWAITING_ACCEPTANCE',
            });
            const result = await service.passInspection('qc1');
            expect(result).toBeDefined();
            expect(result.result).toBe('PASSED');
            expect(mockPrismaService.receivingRecord.update).toHaveBeenCalledWith({
                where: { id: 'rec1' },
                data: { status: 'AWAITING_ACCEPTANCE' },
            });
        });
    });
    describe('rejectInspection() - Quarantining', () => {
        it('should transition GRN to QUARANTINED upon rejecting QC', async () => {
            mockPrismaService.qualityInspection.findUnique.mockResolvedValue({
                id: 'qc2',
                result: 'PENDING',
                receivingRecordId: 'rec2',
                receiving_records: {
                    id: 'rec2',
                    grnNo: 'GRN-2026-002',
                    netWeightKg: 3000,
                    supplierId: 'sup1',
                    suppliers: { name: 'Test Supplier' },
                },
                coffee_origins: { name: 'Sidama' },
                moisturePercent: 14.5,
                primaryDefects: 12,
                secondaryDefects: 20,
                colorRating: 'BROWNISH',
                smellRating: 'FERMENTED_MOLDY',
                foreignMatter: true,
            });
            mockPrismaService.$transaction.mockImplementation(async (callback) => {
                return callback({
                    qualityInspection: {
                        update: jest.fn().mockResolvedValue({
                            id: 'qc2',
                            result: 'REJECTED',
                            acceptedQuantityKg: 0,
                            rejectedQuantityKg: 3000,
                        }),
                    },
                });
            });
            mockPrismaService.receivingRecord.update.mockResolvedValue({
                id: 'rec2',
                status: 'QUARANTINED',
            });
            const result = await service.rejectInspection('qc2', 'Severe mold and high moisture');
            expect(result).toBeDefined();
            expect(mockPrismaService.receivingRecord.update).toHaveBeenCalledWith({
                where: { id: 'rec2' },
                data: { status: 'QUARANTINED' },
            });
        });
    });
    describe('partialAcceptInspection() - Partial Quantity Handling', () => {
        it('should transition GRN to AWAITING_ACCEPTANCE with split quantities', async () => {
            mockPrismaService.qualityInspection.findUnique.mockResolvedValue({
                id: 'qc3',
                result: 'PENDING',
                receivingRecordId: 'rec3',
                receiving_records: {
                    id: 'rec3',
                    grnNo: 'GRN-2026-003',
                    netWeightKg: 4000,
                    supplierId: 'sup1',
                    suppliers: { name: 'Test Supplier' },
                },
                coffee_origins: { name: 'Guji' },
                moisturePercent: 11.5,
                primaryDefects: 2,
                secondaryDefects: 5,
                colorRating: 'GREEN',
                smellRating: 'CLEAN_FRESH',
                foreignMatter: false,
            });
            mockPrismaService.qualityInspection.update.mockResolvedValue({
                id: 'qc3',
                result: 'PARTIAL',
                acceptedQuantityKg: 3000,
                rejectedQuantityKg: 1000,
            });
            mockPrismaService.receivingRecord.update.mockResolvedValue({
                id: 'rec3',
                status: 'AWAITING_ACCEPTANCE',
            });
            const result = await service.partialAcceptInspection('qc3', 3000, '1000 kg contained defect beans, 3000 kg clean');
            expect(result).toBeDefined();
            expect(mockPrismaService.qualityInspection.update).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({
                    result: 'PARTIAL',
                    acceptedQuantityKg: 3000,
                    rejectedQuantityKg: 1000,
                }),
            }));
            expect(mockPrismaService.receivingRecord.update).toHaveBeenCalledWith({
                where: { id: 'rec3' },
                data: { status: 'AWAITING_ACCEPTANCE' },
            });
        });
        it('should validate accepted quantity boundaries', async () => {
            mockPrismaService.qualityInspection.findUnique.mockResolvedValue({
                id: 'qc4',
                result: 'PENDING',
                receiving_records: { netWeightKg: 4000 },
            });
            await expect(service.partialAcceptInspection('qc4', 0, 'Invalid')).rejects.toThrow(common_1.BadRequestException);
            await expect(service.partialAcceptInspection('qc4', 4000, 'Invalid')).rejects.toThrow(common_1.BadRequestException);
        });
    });
    describe('getPendingGRNs()', () => {
        it('should query HOLDING and PENDING records without QC inspection and select coffee_origins', async () => {
            mockPrismaService.receivingRecord.findMany.mockResolvedValue([
                {
                    id: 'rec1',
                    grnNo: 'GRN-2026-001',
                    status: 'HOLDING',
                    coffee_origins: { id: 'o1', name: 'Yirgacheffe', region: 'Gedeo', code: 'YIRG' },
                },
            ]);
            const result = await service.getPendingGRNs();
            expect(result).toHaveLength(1);
            expect(mockPrismaService.receivingRecord.findMany).toHaveBeenCalledWith(expect.objectContaining({
                where: {
                    status: { in: ['HOLDING', 'PENDING'] },
                    quality_inspections: { is: null },
                },
            }));
        });
    });
});
//# sourceMappingURL=quality.service.spec.js.map