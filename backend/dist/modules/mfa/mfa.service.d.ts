import { PrismaService } from '../../prisma/prisma.service';
interface MFASetupResponse {
    secret: string;
    qrCode: string;
    backupCodes: string[];
}
interface MFAVerificationResponse {
    success: boolean;
    message: string;
    token?: string;
}
export declare class MfaService {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    setupTotp(userId: string, userEmail: string): Promise<MFASetupResponse>;
    verifyAndEnableTotp(userId: string, token: string): Promise<MFAVerificationResponse>;
    verifyTotpToken(userId: string, token: string): Promise<boolean>;
    generateSmsOtp(userId: string, phoneNumber: string): Promise<string>;
    verifySmsOtp(userId: string, otp: string): Promise<MFAVerificationResponse>;
    generateEmailOtp(userId: string, email: string): Promise<string>;
    verifyEmailOtp(userId: string, otp: string): Promise<MFAVerificationResponse>;
    useBackupCode(userId: string, backupCode: string): Promise<MFAVerificationResponse>;
    getMfaStatus(userId: string): Promise<any>;
    disableMfa(userId: string, password: string): Promise<MFAVerificationResponse>;
    regenerateBackupCodes(userId: string): Promise<string[]>;
    private generateBackupCodes;
    shouldRequireMfa(userRole: string): Promise<boolean>;
    hasMfaChallenge(userId: string): Promise<boolean>;
}
export {};
