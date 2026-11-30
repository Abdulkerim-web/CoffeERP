import { ScheduledReportsService } from './scheduled-reports.service';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
export declare class ScheduledReportsController {
    private readonly scheduledReportsService;
    private readonly prisma;
    constructor(scheduledReportsService: ScheduledReportsService, prisma: PrismaService);
    getAllScheduledReports(): Promise<{
        success: boolean;
        data: {
            description: string | null;
            id: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            reportType: string;
            schedule: string;
            isEnabled: boolean;
            recipientEmails: string[];
            lastGeneratedAt: Date | null;
            lastSentAt: Date | null;
        }[];
        message: string;
    }>;
    getScheduledReport(id: string): Promise<{
        success: boolean;
        data: {
            description: string | null;
            id: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            reportType: string;
            schedule: string;
            isEnabled: boolean;
            recipientEmails: string[];
            lastGeneratedAt: Date | null;
            lastSentAt: Date | null;
        } | null;
        message: string;
    }>;
    createScheduledReport(createDto: any): Promise<{
        success: boolean;
        data: {
            description: string | null;
            id: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            reportType: string;
            schedule: string;
            isEnabled: boolean;
            recipientEmails: string[];
            lastGeneratedAt: Date | null;
            lastSentAt: Date | null;
        };
        message: string;
    }>;
    updateScheduledReport(id: string, updateDto: any): Promise<{
        success: boolean;
        data: {
            description: string | null;
            id: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            reportType: string;
            schedule: string;
            isEnabled: boolean;
            recipientEmails: string[];
            lastGeneratedAt: Date | null;
            lastSentAt: Date | null;
        };
        message: string;
    }>;
    deleteScheduledReport(id: string): Promise<{
        success: boolean;
        message: string;
    }>;
    generateNow(id: string): Promise<{
        success: boolean;
        message: string;
    }>;
    getReportHistory(query: PaginationDto): Promise<{
        success: boolean;
        data: {
            id: string;
            reportType: string;
            recipientEmails: string[];
            scheduledReportId: string | null;
            reportName: string;
            filePath: string | null;
            fileUrl: string | null;
            generatedAt: Date;
            emailSent: boolean;
            metadata: import("@prisma/client/runtime/library").JsonValue | null;
        }[];
        meta: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
        };
        message: string;
    }>;
}
