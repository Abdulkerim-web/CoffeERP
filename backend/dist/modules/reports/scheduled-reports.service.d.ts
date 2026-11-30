import { PrismaService } from '../../prisma/prisma.service';
import { ReportsService } from './reports.service';
import { EmailService } from '../email/email.service';
export declare class ScheduledReportsService {
    private readonly prisma;
    private readonly reportsService;
    private readonly emailService;
    private readonly logger;
    private readonly reportsDir;
    constructor(prisma: PrismaService, reportsService: ReportsService, emailService: EmailService);
    checkAndGenerateScheduledReports(): Promise<void>;
    generateAndSendReport(scheduledReportId: string): Promise<void>;
    private shouldGenerateReport;
    private generateSalesReportData;
    private generateInventoryReportData;
    private generateFinancialReportData;
    private generateOperationsReportData;
    private generateSalesPDF;
    private generateInventoryPDF;
    private generateFinancialPDF;
    private generateOperationsPDF;
    private sendReportEmail;
}
