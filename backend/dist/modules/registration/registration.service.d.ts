import { PrismaService } from '../../prisma/prisma.service';
import { CreateCustomerRegistrationDto, ReviewRegistrationDto } from './dto/registration.dto';
export declare class RegistrationService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    submitApplication(dto: CreateCustomerRegistrationDto): Promise<{
        id: string;
        status: import(".prisma/client").$Enums.RegistrationStatus;
        referenceNo: string;
        statusToken: string;
        businessName: string;
        contactName: string;
        submittedAt: Date;
        salesRepCodeEntered: string | null;
    }>;
    getPublicStatus(referenceNo: string, token?: string, email?: string): Promise<{
        referenceNo: string;
        status: import(".prisma/client").$Enums.RegistrationStatus;
        businessName: string;
        contactName: string;
        submittedAt: Date;
        reviewedAt: Date | null;
    }>;
    listApplications(status?: string, search?: string): Promise<{
        message: string | null;
        id: string;
        email: string;
        phone: string;
        status: import(".prisma/client").$Enums.RegistrationStatus;
        sales_representative: {
            id: string;
            status: import(".prisma/client").$Enums.UserStatus;
            repCode: string;
            fullName: string;
        } | null;
        customerId: string | null;
        businessType: string;
        address: string;
        city: string;
        tinNumber: string | null;
        salesRepresentativeId: string | null;
        referenceNo: string;
        businessName: string;
        contactName: string;
        alternatePhone: string | null;
        submittedAt: Date;
        reviewedAt: Date | null;
        reviewNotes: string | null;
        userId: string | null;
        salesRepCodeEntered: string | null;
        reviewed_by: {
            id: string;
            email: string;
            name: string;
        } | null;
    }[]>;
    getPendingCount(): Promise<{
        count: number;
    }>;
    getApplicationById(id: string): Promise<{
        customer: {
            id: string;
            name: string;
            customerId: string;
            portalIsActive: boolean;
        } | null;
        message: string | null;
        id: string;
        email: string;
        phone: string;
        status: import(".prisma/client").$Enums.RegistrationStatus;
        sales_representative: {
            id: string;
            status: import(".prisma/client").$Enums.UserStatus;
            repCode: string;
            fullName: string;
        } | null;
        customerId: string | null;
        businessType: string;
        address: string;
        city: string;
        tinNumber: string | null;
        salesRepresentativeId: string | null;
        referenceNo: string;
        businessName: string;
        contactName: string;
        alternatePhone: string | null;
        submittedAt: Date;
        reviewedAt: Date | null;
        reviewNotes: string | null;
        userId: string | null;
        salesRepCodeEntered: string | null;
        reviewed_by: {
            id: string;
            email: string;
            name: string;
        } | null;
    }>;
    approveApplication(id: string, managerUserId: string, dto: ReviewRegistrationDto): Promise<{
        id: string;
        status: import(".prisma/client").$Enums.RegistrationStatus;
        customerId: string | null;
        referenceNo: string;
        reviewedAt: Date | null;
        userId: string | null;
    } | {
        alreadyApproved: boolean;
        id: string;
        referenceNo: string;
        status: "APPROVED";
        customerId: string | null;
        userId: string | null;
    }>;
    denyApplication(id: string, managerUserId: string, dto: ReviewRegistrationDto): Promise<{
        id: string;
        status: import(".prisma/client").$Enums.RegistrationStatus;
        referenceNo: string;
        reviewedAt: Date | null;
    } | {
        alreadyDenied: boolean;
        id: string;
        referenceNo: string;
        status: "DENIED";
    }>;
    private generateReferenceNo;
}
