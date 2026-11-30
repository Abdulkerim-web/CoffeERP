import { MfaService } from './mfa.service';
export declare class MfaController {
    private readonly mfaService;
    constructor(mfaService: MfaService);
    setupTotp(user: any): Promise<any>;
    verifyTotp(user: any, token: string): Promise<any>;
    verifyTotpLogin(user: any, token: string): Promise<any>;
    generateSmsOtp(user: any, phoneNumber: string): Promise<any>;
    verifySmsOtp(user: any, otp: string): Promise<any>;
    generateEmailOtp(user: any): Promise<any>;
    verifyEmailOtp(user: any, otp: string): Promise<any>;
    useBackupCode(user: any, code: string): Promise<any>;
    getMfaStatus(user: any): Promise<any>;
    disableMfa(user: any, password: string): Promise<any>;
    regenerateBackupCodes(user: any): Promise<any>;
}
