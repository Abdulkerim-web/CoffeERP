import { PaginationDto } from '../../common/dto/pagination.dto';
import { MachinesService } from './machines.service';
export declare class MachinesController {
    private readonly svc;
    constructor(svc: MachinesService);
    findAll(q: PaginationDto): Promise<{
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
    summary(): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    create(body: any): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    findOne(id: string): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    updateStatus(id: string, status: string): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    addMaint(id: string, body: any): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
}
