import { PrismaService } from '../../prisma/prisma.service';
import { CreateInspectionDto } from './dto/create-inspection.dto';
import { CreateCuppingDto } from './dto/create-cupping.dto';
import { SubmitCuppingScoreDto } from './dto/submit-cupping-score.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { NotificationsService } from '../notifications/notifications.service';
export declare class QualityService {
    private readonly prisma;
    private readonly notificationsService?;
    constructor(prisma: PrismaService, notificationsService?: NotificationsService | undefined);
    createInspection(dto: CreateInspectionDto, inspectorId: string): Promise<{
        users: {
            name: string;
        };
        receiving_records: {
            suppliers: {
                name: string;
            };
        } & {
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            supplierId: string;
            originId: string | null;
            rejectionReason: string | null;
            grnNo: string;
            purchaseOrderId: string | null;
            receivedDate: Date;
            numberOfBags: number;
            grossWeightKg: number;
            tare: number;
            moisturePercent: number;
            netWeightKg: number;
            acceptedWeightKg: number | null;
            truckNo: string | null;
            driverName: string | null;
            confirmedAt: Date | null;
            rejectedAt: Date | null;
        };
        coffee_origins: {
            name: string;
        };
    } & {
        id: string;
        createdAt: Date;
        updatedAt: Date;
        result: string;
        notes: string | null;
        originId: string;
        moisturePercent: number;
        receivingRecordId: string;
        inspectionNo: string;
        inspectorId: string;
        inspectedAt: Date;
        sampleWeightG: number;
        primaryDefects: number;
        secondaryDefects: number;
        colorRating: number;
        smellRating: number;
        foreignMatter: boolean;
        overallScore: number | null;
        grade: import(".prisma/client").$Enums.CoffeeGrade | null;
        acceptedQuantityKg: number | null;
        rejectedQuantityKg: number | null;
        rejectionReasons: string | null;
        inspectionDuration: number | null;
    }>;
    passInspection(id: string): Promise<{
        users: {
            name: string;
        };
        receiving_records: {
            suppliers: {
                id: string;
                email: string | null;
                name: string;
                phone: string;
                createdAt: Date;
                updatedAt: Date;
                businessType: string | null;
                address: string | null;
                tinNumber: string | null;
                contactPerson: string | null;
                isActive: boolean;
                notes: string | null;
                userId: string | null;
                region: string | null;
                taxId: string | null;
                bankName: string | null;
                bankAccountNo: string | null;
                registrationNo: string | null;
                origins: string[];
                supplierId: string;
                rating: number;
                performanceScore: number;
                onTimeDeliveryPct: number;
                qualityPassPct: number;
                lastDeliveryDate: Date | null;
                totalDeliveries: number;
                verificationStatus: string;
                verifiedAt: Date | null;
                avgBeanQuality: number;
                avgService: number;
                avgTimeliness: number;
                totalEvaluations: number;
            };
        } & {
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            supplierId: string;
            originId: string | null;
            rejectionReason: string | null;
            grnNo: string;
            purchaseOrderId: string | null;
            receivedDate: Date;
            numberOfBags: number;
            grossWeightKg: number;
            tare: number;
            moisturePercent: number;
            netWeightKg: number;
            acceptedWeightKg: number | null;
            truckNo: string | null;
            driverName: string | null;
            confirmedAt: Date | null;
            rejectedAt: Date | null;
        };
        coffee_origins: {
            name: string;
        };
    } & {
        id: string;
        createdAt: Date;
        updatedAt: Date;
        result: string;
        notes: string | null;
        originId: string;
        moisturePercent: number;
        receivingRecordId: string;
        inspectionNo: string;
        inspectorId: string;
        inspectedAt: Date;
        sampleWeightG: number;
        primaryDefects: number;
        secondaryDefects: number;
        colorRating: number;
        smellRating: number;
        foreignMatter: boolean;
        overallScore: number | null;
        grade: import(".prisma/client").$Enums.CoffeeGrade | null;
        acceptedQuantityKg: number | null;
        rejectedQuantityKg: number | null;
        rejectionReasons: string | null;
        inspectionDuration: number | null;
    }>;
    rejectInspection(id: string, notes: string): Promise<{
        users: {
            name: string;
        };
        receiving_records: {
            suppliers: {
                id: string;
                email: string | null;
                name: string;
                phone: string;
                createdAt: Date;
                updatedAt: Date;
                businessType: string | null;
                address: string | null;
                tinNumber: string | null;
                contactPerson: string | null;
                isActive: boolean;
                notes: string | null;
                userId: string | null;
                region: string | null;
                taxId: string | null;
                bankName: string | null;
                bankAccountNo: string | null;
                registrationNo: string | null;
                origins: string[];
                supplierId: string;
                rating: number;
                performanceScore: number;
                onTimeDeliveryPct: number;
                qualityPassPct: number;
                lastDeliveryDate: Date | null;
                totalDeliveries: number;
                verificationStatus: string;
                verifiedAt: Date | null;
                avgBeanQuality: number;
                avgService: number;
                avgTimeliness: number;
                totalEvaluations: number;
            };
        } & {
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            supplierId: string;
            originId: string | null;
            rejectionReason: string | null;
            grnNo: string;
            purchaseOrderId: string | null;
            receivedDate: Date;
            numberOfBags: number;
            grossWeightKg: number;
            tare: number;
            moisturePercent: number;
            netWeightKg: number;
            acceptedWeightKg: number | null;
            truckNo: string | null;
            driverName: string | null;
            confirmedAt: Date | null;
            rejectedAt: Date | null;
        };
        coffee_origins: {
            name: string;
        };
    } & {
        id: string;
        createdAt: Date;
        updatedAt: Date;
        result: string;
        notes: string | null;
        originId: string;
        moisturePercent: number;
        receivingRecordId: string;
        inspectionNo: string;
        inspectorId: string;
        inspectedAt: Date;
        sampleWeightG: number;
        primaryDefects: number;
        secondaryDefects: number;
        colorRating: number;
        smellRating: number;
        foreignMatter: boolean;
        overallScore: number | null;
        grade: import(".prisma/client").$Enums.CoffeeGrade | null;
        acceptedQuantityKg: number | null;
        rejectedQuantityKg: number | null;
        rejectionReasons: string | null;
        inspectionDuration: number | null;
    }>;
    partialAcceptInspection(id: string, acceptedQuantityKg: number, notes: string): Promise<{
        users: {
            name: string;
        };
        receiving_records: {
            suppliers: {
                id: string;
                email: string | null;
                name: string;
                phone: string;
                createdAt: Date;
                updatedAt: Date;
                businessType: string | null;
                address: string | null;
                tinNumber: string | null;
                contactPerson: string | null;
                isActive: boolean;
                notes: string | null;
                userId: string | null;
                region: string | null;
                taxId: string | null;
                bankName: string | null;
                bankAccountNo: string | null;
                registrationNo: string | null;
                origins: string[];
                supplierId: string;
                rating: number;
                performanceScore: number;
                onTimeDeliveryPct: number;
                qualityPassPct: number;
                lastDeliveryDate: Date | null;
                totalDeliveries: number;
                verificationStatus: string;
                verifiedAt: Date | null;
                avgBeanQuality: number;
                avgService: number;
                avgTimeliness: number;
                totalEvaluations: number;
            };
        } & {
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            supplierId: string;
            originId: string | null;
            rejectionReason: string | null;
            grnNo: string;
            purchaseOrderId: string | null;
            receivedDate: Date;
            numberOfBags: number;
            grossWeightKg: number;
            tare: number;
            moisturePercent: number;
            netWeightKg: number;
            acceptedWeightKg: number | null;
            truckNo: string | null;
            driverName: string | null;
            confirmedAt: Date | null;
            rejectedAt: Date | null;
        };
        coffee_origins: {
            name: string;
        };
    } & {
        id: string;
        createdAt: Date;
        updatedAt: Date;
        result: string;
        notes: string | null;
        originId: string;
        moisturePercent: number;
        receivingRecordId: string;
        inspectionNo: string;
        inspectorId: string;
        inspectedAt: Date;
        sampleWeightG: number;
        primaryDefects: number;
        secondaryDefects: number;
        colorRating: number;
        smellRating: number;
        foreignMatter: boolean;
        overallScore: number | null;
        grade: import(".prisma/client").$Enums.CoffeeGrade | null;
        acceptedQuantityKg: number | null;
        rejectedQuantityKg: number | null;
        rejectionReasons: string | null;
        inspectionDuration: number | null;
    }>;
    getDashboardStats(inspectorId?: string): Promise<{
        pending: {
            count: number;
        };
        today: {
            completed: number;
            passed: number;
            rejected: number;
            partial: number;
        };
        week: {
            total: number;
            passed: number;
            rejected: number;
            partial: number;
        };
        month: {
            total: number;
            passed: number;
            passRate: number;
        };
        allTime: {
            total: number;
        };
        recentInspections: ({
            users: {
                name: string;
            };
            receiving_records: {
                suppliers: {
                    name: string;
                };
            } & {
                id: string;
                status: string;
                createdAt: Date;
                updatedAt: Date;
                notes: string | null;
                supplierId: string;
                originId: string | null;
                rejectionReason: string | null;
                grnNo: string;
                purchaseOrderId: string | null;
                receivedDate: Date;
                numberOfBags: number;
                grossWeightKg: number;
                tare: number;
                moisturePercent: number;
                netWeightKg: number;
                acceptedWeightKg: number | null;
                truckNo: string | null;
                driverName: string | null;
                confirmedAt: Date | null;
                rejectedAt: Date | null;
            };
            coffee_origins: {
                name: string;
            };
        } & {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            result: string;
            notes: string | null;
            originId: string;
            moisturePercent: number;
            receivingRecordId: string;
            inspectionNo: string;
            inspectorId: string;
            inspectedAt: Date;
            sampleWeightG: number;
            primaryDefects: number;
            secondaryDefects: number;
            colorRating: number;
            smellRating: number;
            foreignMatter: boolean;
            overallScore: number | null;
            grade: import(".prisma/client").$Enums.CoffeeGrade | null;
            acceptedQuantityKg: number | null;
            rejectedQuantityKg: number | null;
            rejectionReasons: string | null;
            inspectionDuration: number | null;
        })[];
        gradeDistribution: {
            grade: import(".prisma/client").$Enums.CoffeeGrade | null;
            count: number;
        }[];
    }>;
    getMyInspections(inspectorId: string, query: PaginationDto & {
        result?: string;
    }): Promise<{
        success: boolean;
        data: ({
            users: {
                name: string;
            };
            receiving_records: {
                purchase_orders: {
                    orderNo: string;
                } | null;
                suppliers: {
                    id: string;
                    name: string;
                };
            } & {
                id: string;
                status: string;
                createdAt: Date;
                updatedAt: Date;
                notes: string | null;
                supplierId: string;
                originId: string | null;
                rejectionReason: string | null;
                grnNo: string;
                purchaseOrderId: string | null;
                receivedDate: Date;
                numberOfBags: number;
                grossWeightKg: number;
                tare: number;
                moisturePercent: number;
                netWeightKg: number;
                acceptedWeightKg: number | null;
                truckNo: string | null;
                driverName: string | null;
                confirmedAt: Date | null;
                rejectedAt: Date | null;
            };
            coffee_origins: {
                id: string;
                name: string;
            };
        } & {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            result: string;
            notes: string | null;
            originId: string;
            moisturePercent: number;
            receivingRecordId: string;
            inspectionNo: string;
            inspectorId: string;
            inspectedAt: Date;
            sampleWeightG: number;
            primaryDefects: number;
            secondaryDefects: number;
            colorRating: number;
            smellRating: number;
            foreignMatter: boolean;
            overallScore: number | null;
            grade: import(".prisma/client").$Enums.CoffeeGrade | null;
            acceptedQuantityKg: number | null;
            rejectedQuantityKg: number | null;
            rejectionReasons: string | null;
            inspectionDuration: number | null;
        })[];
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
    getPendingGRNs(): Promise<({
        purchase_orders: {
            id: string;
            purchase_requests: {
                id: string;
                requestNo: string;
                qualityRequirements: string | null;
                coffee_origins: {
                    id: string;
                    name: string;
                    region: string;
                    code: string;
                };
            } | null;
            quantityKg: number;
            orderNo: string;
            agreedPricePerKg: number;
        } | null;
        suppliers: {
            id: string;
            name: string;
            region: string | null;
        };
        coffee_origins: {
            id: string;
            name: string;
            region: string;
            code: string;
        } | null;
    } & {
        id: string;
        status: string;
        createdAt: Date;
        updatedAt: Date;
        notes: string | null;
        supplierId: string;
        originId: string | null;
        rejectionReason: string | null;
        grnNo: string;
        purchaseOrderId: string | null;
        receivedDate: Date;
        numberOfBags: number;
        grossWeightKg: number;
        tare: number;
        moisturePercent: number;
        netWeightKg: number;
        acceptedWeightKg: number | null;
        truckNo: string | null;
        driverName: string | null;
        confirmedAt: Date | null;
        rejectedAt: Date | null;
    })[]>;
    findAllInspections(query: PaginationDto): Promise<{
        success: boolean;
        data: ({
            users: {
                name: string;
            };
            receiving_records: {
                purchase_orders: {
                    orderNo: string;
                } | null;
                suppliers: {
                    name: string;
                };
            } & {
                id: string;
                status: string;
                createdAt: Date;
                updatedAt: Date;
                notes: string | null;
                supplierId: string;
                originId: string | null;
                rejectionReason: string | null;
                grnNo: string;
                purchaseOrderId: string | null;
                receivedDate: Date;
                numberOfBags: number;
                grossWeightKg: number;
                tare: number;
                moisturePercent: number;
                netWeightKg: number;
                acceptedWeightKg: number | null;
                truckNo: string | null;
                driverName: string | null;
                confirmedAt: Date | null;
                rejectedAt: Date | null;
            };
            coffee_origins: {
                name: string;
            };
        } & {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            result: string;
            notes: string | null;
            originId: string;
            moisturePercent: number;
            receivingRecordId: string;
            inspectionNo: string;
            inspectorId: string;
            inspectedAt: Date;
            sampleWeightG: number;
            primaryDefects: number;
            secondaryDefects: number;
            colorRating: number;
            smellRating: number;
            foreignMatter: boolean;
            overallScore: number | null;
            grade: import(".prisma/client").$Enums.CoffeeGrade | null;
            acceptedQuantityKg: number | null;
            rejectedQuantityKg: number | null;
            rejectionReasons: string | null;
            inspectionDuration: number | null;
        })[];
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
    createCupping(dto: CreateCuppingDto, cuppingLeadId: string): Promise<{
        users: {
            name: string;
        };
        coffee_origins: {
            name: string;
        };
    } & {
        id: string;
        createdAt: Date;
        updatedAt: Date;
        notes: string | null;
        originId: string;
        grade: import(".prisma/client").$Enums.CoffeeGrade | null;
        roastLevel: import(".prisma/client").$Enums.RoastLevel;
        balance: number;
        inventoryLotId: string | null;
        fragranceAroma: number;
        flavor: number;
        aftertaste: number;
        acidity: number;
        body: number;
        uniformity: number;
        cleanCup: number;
        sweetness: number;
        overall: number;
        defectsPenalty: number;
        sessionNo: string;
        sessionDate: Date;
        finalScore: number | null;
        isFinalized: boolean;
        cuppingLeadId: string;
    }>;
    submitCuppingScore(id: string, dto: SubmitCuppingScoreDto): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        notes: string | null;
        originId: string;
        grade: import(".prisma/client").$Enums.CoffeeGrade | null;
        roastLevel: import(".prisma/client").$Enums.RoastLevel;
        balance: number;
        inventoryLotId: string | null;
        fragranceAroma: number;
        flavor: number;
        aftertaste: number;
        acidity: number;
        body: number;
        uniformity: number;
        cleanCup: number;
        sweetness: number;
        overall: number;
        defectsPenalty: number;
        sessionNo: string;
        sessionDate: Date;
        finalScore: number | null;
        isFinalized: boolean;
        cuppingLeadId: string;
    }>;
    finalizeCupping(id: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        notes: string | null;
        originId: string;
        grade: import(".prisma/client").$Enums.CoffeeGrade | null;
        roastLevel: import(".prisma/client").$Enums.RoastLevel;
        balance: number;
        inventoryLotId: string | null;
        fragranceAroma: number;
        flavor: number;
        aftertaste: number;
        acidity: number;
        body: number;
        uniformity: number;
        cleanCup: number;
        sweetness: number;
        overall: number;
        defectsPenalty: number;
        sessionNo: string;
        sessionDate: Date;
        finalScore: number | null;
        isFinalized: boolean;
        cuppingLeadId: string;
    }>;
    findAllCuppings(query: PaginationDto): Promise<{
        success: boolean;
        data: ({
            users: {
                name: string;
            };
            coffee_origins: {
                name: string;
            };
        } & {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            originId: string;
            grade: import(".prisma/client").$Enums.CoffeeGrade | null;
            roastLevel: import(".prisma/client").$Enums.RoastLevel;
            balance: number;
            inventoryLotId: string | null;
            fragranceAroma: number;
            flavor: number;
            aftertaste: number;
            acidity: number;
            body: number;
            uniformity: number;
            cleanCup: number;
            sweetness: number;
            overall: number;
            defectsPenalty: number;
            sessionNo: string;
            sessionDate: Date;
            finalScore: number | null;
            isFinalized: boolean;
            cuppingLeadId: string;
        })[];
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
    private calculateGrade;
    private updateSupplierQualityMetrics;
    private notifyRoles;
}
