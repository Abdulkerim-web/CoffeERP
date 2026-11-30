import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
export declare class MachinesService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    findAll(query: PaginationDto): Promise<{
        success: boolean;
        data: ({
            maintenance_logs: {
                description: string;
                id: string;
                createdAt: Date;
                notes: string | null;
                machineId: string;
                performedAt: Date;
                maintenanceType: string;
                technicianName: string | null;
                partsReplaced: string | null;
                costETB: number;
                durationHours: number;
                nextServiceDate: Date | null;
            }[];
        } & {
            type: string;
            id: string;
            name: string;
            status: import(".prisma/client").$Enums.MachineStatus;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            capacity: string | null;
            machineId: string;
            brand: string | null;
            model: string | null;
            serialNumber: string | null;
            purchaseDate: Date | null;
            location: string | null;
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
    findOne(id: string): Promise<{
        maintenance_logs: {
            description: string;
            id: string;
            createdAt: Date;
            notes: string | null;
            machineId: string;
            performedAt: Date;
            maintenanceType: string;
            technicianName: string | null;
            partsReplaced: string | null;
            costETB: number;
            durationHours: number;
            nextServiceDate: Date | null;
        }[];
    } & {
        type: string;
        id: string;
        name: string;
        status: import(".prisma/client").$Enums.MachineStatus;
        createdAt: Date;
        updatedAt: Date;
        notes: string | null;
        capacity: string | null;
        machineId: string;
        brand: string | null;
        model: string | null;
        serialNumber: string | null;
        purchaseDate: Date | null;
        location: string | null;
    }>;
    create(data: any): Promise<{
        type: string;
        id: string;
        name: string;
        status: import(".prisma/client").$Enums.MachineStatus;
        createdAt: Date;
        updatedAt: Date;
        notes: string | null;
        capacity: string | null;
        machineId: string;
        brand: string | null;
        model: string | null;
        serialNumber: string | null;
        purchaseDate: Date | null;
        location: string | null;
    }>;
    updateStatus(id: string, status: string): Promise<{
        type: string;
        id: string;
        name: string;
        status: import(".prisma/client").$Enums.MachineStatus;
        createdAt: Date;
        updatedAt: Date;
        notes: string | null;
        capacity: string | null;
        machineId: string;
        brand: string | null;
        model: string | null;
        serialNumber: string | null;
        purchaseDate: Date | null;
        location: string | null;
    }>;
    addMaintenanceLog(machineId: string, data: any): Promise<{
        description: string;
        id: string;
        createdAt: Date;
        notes: string | null;
        machineId: string;
        performedAt: Date;
        maintenanceType: string;
        technicianName: string | null;
        partsReplaced: string | null;
        costETB: number;
        durationHours: number;
        nextServiceDate: Date | null;
    }>;
    getStatusSummary(): Promise<{
        total: number;
        active: number;
        idle: number;
        maintenance: number;
        machines: {
            type: string;
            id: string;
            name: string;
            status: import(".prisma/client").$Enums.MachineStatus;
            createdAt: Date;
            updatedAt: Date;
            notes: string | null;
            capacity: string | null;
            machineId: string;
            brand: string | null;
            model: string | null;
            serialNumber: string | null;
            purchaseDate: Date | null;
            location: string | null;
        }[];
    }>;
}
