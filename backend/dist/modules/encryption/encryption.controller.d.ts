import { EncryptionService } from './encryption.service';
import { AuditService } from '../audit/audit.service';
declare class EncryptPayloadDto {
    data: string;
    context?: string;
}
declare class DecryptPayloadDto {
    ciphertext: string;
    context?: string;
}
declare class MaskDataDto {
    data: string;
    type: 'email' | 'phone' | 'card' | 'identifier';
}
declare class GenerateTokenDto {
    length?: number;
}
export declare class EncryptionController {
    private readonly encryptionService;
    private readonly auditService;
    private readonly logger;
    constructor(encryptionService: EncryptionService, auditService: AuditService);
    encrypt(payload: EncryptPayloadDto, user: any): Promise<{
        success: boolean;
        data: {
            ciphertext: string;
        };
        message: string;
        error?: undefined;
    } | {
        success: boolean;
        error: string;
        message: string;
        data?: undefined;
    }>;
    decrypt(payload: DecryptPayloadDto, user: any): Promise<{
        success: boolean;
        data: {
            plaintext: string;
        };
        message: string;
        error?: undefined;
    } | {
        success: boolean;
        error: string;
        message: string;
        data?: undefined;
    }>;
    maskData(payload: MaskDataDto, user: any): Promise<{
        success: boolean;
        data: {
            masked: string;
        };
        message: string;
        error?: undefined;
    } | {
        success: boolean;
        error: string;
        message: string;
        data?: undefined;
    }>;
    generateToken(payload: GenerateTokenDto, user: any): Promise<{
        success: boolean;
        data: {
            token: string;
        };
        message: string;
        error?: undefined;
    } | {
        success: boolean;
        error: string;
        message: string;
        data?: undefined;
    }>;
    getStatus(): Promise<{
        success: boolean;
        data: {
            encryptionEnabled: boolean;
            algorithm: string;
            keyDerivation: string;
            status: string;
        };
        message: string;
    }>;
    getGdprCompliance(): Promise<{
        success: boolean;
        data: {
            dataEncryption: boolean;
            fieldLevelEncryption: boolean;
            dataMasking: boolean;
            secureTokenGeneration: boolean;
            auditLogging: boolean;
            retentionPolicy: string;
            dataSubjectRights: {
                rightToAccess: boolean;
                rightToRectification: boolean;
                rightToErasure: boolean;
                rightToDataPortability: boolean;
            };
        };
        message: string;
    }>;
    getKeyRotationInfo(): Promise<{
        success: boolean;
        data: {
            keyRotationEnabled: boolean;
            rotationFrequency: string;
            lastRotation: Date;
            nextRotation: Date;
            keyVersions: number;
            recommendation: string;
        };
        message: string;
    }>;
}
export {};
