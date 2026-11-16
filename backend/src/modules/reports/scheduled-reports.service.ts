import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../../prisma/prisma.service';
import { ReportsService } from './reports.service';
import { EmailService } from '../email/email.service';
import * as PDFDocument from 'pdfkit';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class ScheduledReportsService {
  private readonly logger = new Logger(ScheduledReportsService.name);
  private readonly reportsDir = path.join(process.cwd(), 'reports');

  constructor(
    private readonly prisma: PrismaService,
    private readonly reportsService: ReportsService,
    private readonly emailService: EmailService,
  ) {
    // Ensure reports directory exists
    if (!fs.existsSync(this.reportsDir)) {
      fs.mkdirSync(this.reportsDir, { recursive: true });
    }
  }

  @Cron(CronExpression.EVERY_DAY_AT_9AM)
  async checkAndGenerateScheduledReports(): Promise<void> {
    this.logger.log('Checking for scheduled reports to generate...');

    try {
      const enabledReports = await this.prisma.scheduledReport.findMany({
        where: {
          isEnabled: true,
        },
      });

      for (const report of enabledReports) {
        const shouldGenerate = this.shouldGenerateReport(report.schedule);

        if (shouldGenerate) {
          await this.generateAndSendReport(report.id);
        }
      }
    } catch (error) {
      const err = error as Error;
      this.logger.error(
        `Failed to check scheduled reports: ${err.message}`,
        err.stack,
      );
    }
  }

  async generateAndSendReport(scheduledReportId: string): Promise<void> {
    try {
      const scheduledReport = await this.prisma.scheduledReport.findUnique({
        where: { id: scheduledReportId },
      });

      if (!scheduledReport || !scheduledReport.isEnabled) {
        return;
      }

      this.logger.log(`Generating report: ${scheduledReport.name}`);

      let reportData: any;
      let pdfPath: string;

      switch (scheduledReport.reportType) {
        case 'SALES':
          reportData = await this.generateSalesReportData();
          pdfPath = await this.generateSalesPDF(reportData, scheduledReport.name);
          break;

        case 'INVENTORY':
          reportData = await this.generateInventoryReportData();
          pdfPath = await this.generateInventoryPDF(reportData, scheduledReport.name);
          break;

        case 'FINANCIAL':
          reportData = await this.generateFinancialReportData();
          pdfPath = await this.generateFinancialPDF(reportData, scheduledReport.name);
          break;

        case 'OPERATIONS':
          reportData = await this.generateOperationsReportData();
          pdfPath = await this.generateOperationsPDF(reportData, scheduledReport.name);
          break;

        default:
          this.logger.warn(`Unknown report type: ${scheduledReport.reportType}`);
          return;
      }

      // Send email with PDF attachment
      const emailSent = await this.sendReportEmail(
        scheduledReport,
        pdfPath,
        reportData,
      );

      // Save to history
      await this.prisma.reportHistory.create({
        data: {
          scheduledReportId: scheduledReport.id,
          reportType: scheduledReport.reportType,
          reportName: scheduledReport.name,
          filePath: pdfPath,
          emailSent,
          recipientEmails: scheduledReport.recipientEmails,
          metadata: reportData,
        },
      });

      // Update last generated timestamp
      await this.prisma.scheduledReport.update({
        where: { id: scheduledReport.id },
        data: {
          lastGeneratedAt: new Date(),
          lastSentAt: emailSent ? new Date() : undefined,
        },
      });

      this.logger.log(
        `Report generated successfully: ${scheduledReport.name}`,
      );
    } catch (error) {
      const err = error as Error;
      this.logger.error(
        `Failed to generate report: ${err.message}`,
        err.stack,
      );
    }
  }

  private shouldGenerateReport(cronExpression: string): boolean {
    // Simple logic - in production use a proper cron parser
    const now = new Date();
    const dayOfWeek = now.getDay();
    const hour = now.getHours();

    // For now, check common patterns
    if (cronExpression === '0 9 * * 1') {
      // Every Monday at 9 AM
      return dayOfWeek === 1 && hour === 9;
    }

    if (cronExpression === '0 9 1 * *') {
      // First day of month at 9 AM
      return now.getDate() === 1 && hour === 9;
    }

    return false;
  }

  private async generateSalesReportData(): Promise<any> {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 30); // Last 30 days

    const salesData = await this.reportsService.getSalesReport(
      startDate,
      endDate,
    );

    return {
      period: `${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}`,
      ...salesData,
    };
  }

  private async generateInventoryReportData(): Promise<any> {
    return this.reportsService.getInventoryReport();
  }

  private async generateFinancialReportData(): Promise<any> {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - 1);

    const [receivables, payments, expenses] = await Promise.all([
      this.prisma.customerReceivable.aggregate({
        _sum: { balance: true },
        where: { status: { in: ['UNPAID', 'PARTIAL'] } },
      }),
      this.prisma.paymentTransaction.aggregate({
        _sum: { amount: true },
        where: {
          createdAt: { gte: startDate, lte: endDate },
        },
      }),
      this.prisma.expenseRecord.aggregate({
        _sum: { amount: true },
        where: {
          status: 'APPROVED',
          expenseDate: { gte: startDate, lte: endDate },
        },
      }),
    ]);

    return {
      period: `${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}`,
      outstandingReceivables: receivables._sum.balance || 0,
      paymentsReceived: payments._sum.amount || 0,
      expenses: expenses._sum.amount || 0,
      netIncome: (payments._sum.amount || 0) - (expenses._sum.amount || 0),
    };
  }

  private async generateOperationsReportData(): Promise<any> {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 7); // Last 7 days

    const [roastingJobs, packingJobs, deliveries, qualityInspections] =
      await Promise.all([
        this.prisma.roastingJob.count({
          where: {
            createdAt: { gte: startDate, lte: endDate },
            status: 'COMPLETED',
          },
        }),
        this.prisma.packingJob.count({
          where: {
            createdAt: { gte: startDate, lte: endDate },
            status: 'COMPLETED',
          },
        }),
        this.prisma.deliveryRecord.count({
          where: {
            createdAt: { gte: startDate, lte: endDate },
            status: 'DELIVERED',
          },
        }),
        this.prisma.qualityInspection.count({
          where: {
            createdAt: { gte: startDate, lte: endDate },
          },
        }),
      ]);

    return {
      period: `${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}`,
      roastingJobsCompleted: roastingJobs,
      packingJobsCompleted: packingJobs,
      deliveriesCompleted: deliveries,
      qualityInspectionsPerformed: qualityInspections,
    };
  }

  private async generateSalesPDF(data: any, reportName: string): Promise<string> {
    const fileName = `${reportName.replace(/\s+/g, '_')}_${Date.now()}.pdf`;
    const filePath = path.join(this.reportsDir, fileName);

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 50 });
      const stream = fs.createWriteStream(filePath);

      doc.pipe(stream);

      // Header
      doc.fontSize(20).text('Coffee Roasting ERP', { align: 'center' });
      doc.fontSize(16).text(reportName, { align: 'center' });
      doc.moveDown();
      doc.fontSize(12).text(`Period: ${data.period}`, { align: 'center' });
      doc.moveDown(2);

      // Sales Summary
      doc.fontSize(14).text('Sales Summary', { underline: true });
      doc.moveDown();
      doc.fontSize(11);
      doc.text(`Total Revenue: ETB ${data.totalRevenue?.toFixed(2) || '0.00'}`);
      doc.text(`Total Orders: ${data.totalOrders || 0}`);
      doc.text(`Average Order Value: ETB ${data.avgOrderValue?.toFixed(2) || '0.00'}`);
      doc.moveDown(2);

      // Footer
      doc.fontSize(10).text(`Generated on: ${new Date().toLocaleString()}`, {
        align: 'center',
      });

      doc.end();

      stream.on('finish', () => resolve(filePath));
      stream.on('error', reject);
    });
  }

  private async generateInventoryPDF(data: any, reportName: string): Promise<string> {
    const fileName = `${reportName.replace(/\s+/g, '_')}_${Date.now()}.pdf`;
    const filePath = path.join(this.reportsDir, fileName);

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 50 });
      const stream = fs.createWriteStream(filePath);

      doc.pipe(stream);

      doc.fontSize(20).text('Coffee Roasting ERP', { align: 'center' });
      doc.fontSize(16).text(reportName, { align: 'center' });
      doc.moveDown(2);

      doc.fontSize(14).text('Inventory Summary', { underline: true });
      doc.moveDown();
      doc.fontSize(11);
      doc.text(`Total Stock Value: ETB ${data.totalValue?.toFixed(2) || '0.00'}`);
      doc.text(`Total Weight: ${data.totalWeight?.toFixed(2) || '0.00'} kg`);
      doc.text(`Active Lots: ${data.activeLots || 0}`);
      doc.moveDown(2);

      doc.fontSize(10).text(`Generated on: ${new Date().toLocaleString()}`, {
        align: 'center',
      });

      doc.end();

      stream.on('finish', () => resolve(filePath));
      stream.on('error', reject);
    });
  }

  private async generateFinancialPDF(data: any, reportName: string): Promise<string> {
    const fileName = `${reportName.replace(/\s+/g, '_')}_${Date.now()}.pdf`;
    const filePath = path.join(this.reportsDir, fileName);

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 50 });
      const stream = fs.createWriteStream(filePath);

      doc.pipe(stream);

      doc.fontSize(20).text('Coffee Roasting ERP', { align: 'center' });
      doc.fontSize(16).text(reportName, { align: 'center' });
      doc.moveDown();
      doc.fontSize(12).text(`Period: ${data.period}`, { align: 'center' });
      doc.moveDown(2);

      doc.fontSize(14).text('Financial Summary', { underline: true });
      doc.moveDown();
      doc.fontSize(11);
      doc.text(`Payments Received: ETB ${data.paymentsReceived?.toFixed(2)}`);
      doc.text(`Expenses: ETB ${data.expenses?.toFixed(2)}`);
      doc.text(`Net Income: ETB ${data.netIncome?.toFixed(2)}`);
      doc.text(`Outstanding Receivables: ETB ${data.outstandingReceivables?.toFixed(2)}`);
      doc.moveDown(2);

      doc.fontSize(10).text(`Generated on: ${new Date().toLocaleString()}`, {
        align: 'center',
      });

      doc.end();

      stream.on('finish', () => resolve(filePath));
      stream.on('error', reject);
    });
  }

  private async generateOperationsPDF(data: any, reportName: string): Promise<string> {
    const fileName = `${reportName.replace(/\s+/g, '_')}_${Date.now()}.pdf`;
    const filePath = path.join(this.reportsDir, fileName);

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 50 });
      const stream = fs.createWriteStream(filePath);

      doc.pipe(stream);

      doc.fontSize(20).text('Coffee Roasting ERP', { align: 'center' });
      doc.fontSize(16).text(reportName, { align: 'center' });
      doc.moveDown();
      doc.fontSize(12).text(`Period: ${data.period}`, { align: 'center' });
      doc.moveDown(2);

      doc.fontSize(14).text('Operations Summary', { underline: true });
      doc.moveDown();
      doc.fontSize(11);
      doc.text(`Roasting Jobs Completed: ${data.roastingJobsCompleted}`);
      doc.text(`Packing Jobs Completed: ${data.packingJobsCompleted}`);
      doc.text(`Deliveries Completed: ${data.deliveriesCompleted}`);
      doc.text(`Quality Inspections: ${data.qualityInspectionsPerformed}`);
      doc.moveDown(2);

      doc.fontSize(10).text(`Generated on: ${new Date().toLocaleString()}`, {
        align: 'center',
      });

      doc.end();

      stream.on('finish', () => resolve(filePath));
      stream.on('error', reject);
    });
  }

  private async sendReportEmail(
    scheduledReport: any,
    pdfPath: string,
    reportData: any,
  ): Promise<boolean> {
    if (!scheduledReport.recipientEmails || scheduledReport.recipientEmails.length === 0) {
      return false;
    }

    const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background-color: #7c3aed; color: white; padding: 20px; border-radius: 8px 8px 0 0; }
    .content { background-color: #f9fafb; padding: 20px; border-radius: 0 0 8px 8px; }
    .footer { margin-top: 20px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 12px; color: #6b7280; text-align: center; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h2 style="margin: 0;">${scheduledReport.name}</h2>
    </div>
    <div class="content">
      <p>Your scheduled report has been generated and is attached to this email.</p>
      <p><strong>Report Type:</strong> ${scheduledReport.reportType}</p>
      <p><strong>Generated:</strong> ${new Date().toLocaleString()}</p>
      ${reportData.period ? `<p><strong>Period:</strong> ${reportData.period}</p>` : ''}
    </div>
    <div class="footer">
      <p>Coffee Roasting ERP - Automated Reporting System</p>
    </div>
  </div>
</body>
</html>
    `.trim();

    return this.emailService.sendEmail({
      to: scheduledReport.recipientEmails,
      subject: `${scheduledReport.name} - ${new Date().toLocaleDateString()}`,
      html: emailHtml,
      attachments: [
        {
          filename: path.basename(pdfPath),
          path: pdfPath,
        },
      ],
    });
  }
}
