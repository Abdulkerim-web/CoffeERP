export declare class EncryptionService {
    private readonly logger;
    private readonly config;
    private masterKey;
    constructor();
    encrypt(plaintext: string): string;
    decrypt(ciphertext: string): string;
    hashSensitiveData(data: string, salt?: Buffer): {
        hash: string;
        salt: string;
    };
    verifyHashedData(data: string, hash: string, salt: string): boolean;
    maskEmail(email: string): string;
    maskPhoneNumber(phone: string): string;
    maskCardNumber(cardNumber: string): string;
    maskPersonalIdentifier(identifier: string): string;
    generateSecureToken(length?: number): string;
    encryptSensitiveFields<T extends Record<string, any>>(data: T, fieldsToEncrypt: (keyof T)[]): T;
    decryptSensitiveFields<T extends Record<string, any>>(data: T, fieldsToDecrypt: (keyof T)[]): T;
    encryptDeterministic(plaintext: string): string;
    deriveKeyFromPassword(password: string, salt?: Buffer): Buffer;
    timingSafeCompare(a: string, b: string): boolean;
}
