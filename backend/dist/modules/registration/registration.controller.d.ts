import { RegistrationService } from './registration.service';
import { CreateCustomerRegistrationDto, ReviewRegistrationDto } from './dto/registration.dto';
export declare class RegistrationController {
    private readonly registrationService;
    constructor(registrationService: RegistrationService);
    submit(dto: CreateCustomerRegistrationDto): Promise<{
        success: boolean;
        data: {
            id: string;
            status: import(".prisma/client").$Enums.RegistrationStatus;
            referenceNo: string;
            statusToken: string;
            businessName: string;
            contactName: string;
            submittedAt: Date;
            salesRepCodeEntered: string | null;
        };
        message: string;
    }>;
    getStatus(ref: string, token?: string, email?: string): Promise<{
        success: boolean;
        data: {
            referenceNo: string;
            status: import(".prisma/client").$Enums.RegistrationStatus;
            businessName: string;
            contactName: string;
            submittedAt: Date;
            reviewedAt: Date | null;
        };
        message: string;
    }>;
    list(status?: string, search?: string): Promise<{
        success: boolean;
        data: {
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
        }[];
        message: string;
    }>;
    pendingCount(): Promise<{
        success: boolean;
        data: {
            count: number;
        };
        message: string;
    }>;
    findOne(id: string): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    approve(id: string, managerUserId: string, dto: ReviewRegistrationDto): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    deny(id: string, managerUserId: string, dto: ReviewRegistrationDto): Promise<{
        success: boolean;
        data: {
            id: string;
            status: import(".prisma/client").$Enums.RegistrationStatus;
            referenceNo: string;
            reviewedAt: Date | null;
        } | {
            alreadyDenied: boolean;
            id: string;
            referenceNo: string;
            status: "DENIED";
        };
        message: string;
    }>;
}
