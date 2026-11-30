"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var EncryptionService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.EncryptionService = void 0;
const common_1 = require("@nestjs/common");
const crypto = require("crypto");
let EncryptionService = EncryptionService_1 = class EncryptionService {
    constructor() {
        this.logger = new common_1.Logger(EncryptionService_1.name);
        this.config = {
            algorithm: 'aes-256-gcm',
            keyDerivation: 'pbkdf2',
            tagLength: 16,
            saltLength: 16,
        };
        const keyEnv = process.env.ENCRYPTION_KEY;
        if (!keyEnv) {
            this.logger.warn('ENCRYPTION_KEY not set. Using generated key (NOT FOR PRODUCTION)');
            this.masterKey = crypto.randomBytes(32);
        }
        else {
            this.masterKey = Buffer.from(keyEnv, 'base64');
        }
    }
    encrypt(plaintext) {
        try {
            const iv = crypto.randomBytes(12);
            const cipher = crypto.createCipheriv(this.config.algorithm, this.masterKey, iv);
            let encrypted = cipher.update(plaintext, 'utf8', 'hex');
            encrypted += cipher.final('hex');
            const authTag = cipher.getAuthTag();
            const result = `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
            return result;
        }
        catch (error) {
            this.logger.error('Encryption error:', error);
            throw error;
        }
    }
    decrypt(ciphertext) {
        try {
            const parts = ciphertext.split(':');
            if (parts.length !== 3) {
                throw new Error('Invalid ciphertext format');
            }
            const [ivHex, authTagHex, encrypted] = parts;
            const iv = Buffer.from(ivHex, 'hex');
            const authTag = Buffer.from(authTagHex, 'hex');
            const decipher = crypto.createDecipheriv(this.config.algorithm, this.masterKey, iv);
            decipher.setAuthTag(authTag);
            let decrypted = decipher.update(encrypted, 'hex', 'utf8');
            decrypted += decipher.final('utf8');
            return decrypted;
        }
        catch (error) {
            this.logger.error('Decryption error:', error);
            throw error;
        }
    }
    hashSensitiveData(data, salt) {
        try {
            const saltBuffer = salt || crypto.randomBytes(this.config.saltLength);
            const hash = crypto
                .pbkdf2Sync(data, saltBuffer, 100000, 32, 'sha256')
                .toString('hex');
            return {
                hash,
                salt: saltBuffer.toString('hex'),
            };
        }
        catch (error) {
            this.logger.error('Hashing error:', error);
            throw error;
        }
    }
    verifyHashedData(data, hash, salt) {
        try {
            const saltBuffer = Buffer.from(salt, 'hex');
            const { hash: computedHash } = this.hashSensitiveData(data, saltBuffer);
            return computedHash === hash;
        }
        catch (error) {
            this.logger.error('Hash verification error:', error);
            return false;
        }
    }
    maskEmail(email) {
        const [local, domain] = email.split('@');
        const maskedLocal = local.substring(0, 2) + '*'.repeat(local.length - 2);
        return `${maskedLocal}@${domain}`;
    }
    maskPhoneNumber(phone) {
        return phone.replace(/\d(?=\d{4})/g, '*');
    }
    maskCardNumber(cardNumber) {
        const cleaned = cardNumber.replace(/\D/g, '');
        return '*'.repeat(12) + cleaned.slice(-4);
    }
    maskPersonalIdentifier(identifier) {
        if (identifier.length <= 3)
            return identifier;
        return identifier.substring(0, 2) + '*'.repeat(identifier.length - 4) + identifier.slice(-2);
    }
    generateSecureToken(length = 32) {
        return crypto.randomBytes(length).toString('hex');
    }
    encryptSensitiveFields(data, fieldsToEncrypt) {
        const encrypted = { ...data };
        for (const field of fieldsToEncrypt) {
            if (encrypted[field] && typeof encrypted[field] === 'string') {
                encrypted[field] = this.encrypt(encrypted[field]);
            }
        }
        return encrypted;
    }
    decryptSensitiveFields(data, fieldsToDecrypt) {
        const decrypted = { ...data };
        for (const field of fieldsToDecrypt) {
            if (decrypted[field] && typeof decrypted[field] === 'string') {
                try {
                    decrypted[field] = this.decrypt(decrypted[field]);
                }
                catch (error) {
                    this.logger.warn(`Failed to decrypt field ${String(field)}`);
                }
            }
        }
        return decrypted;
    }
    encryptDeterministic(plaintext) {
        const hmac = crypto.createHmac('sha256', this.masterKey);
        hmac.update(plaintext);
        return hmac.digest('hex');
    }
    deriveKeyFromPassword(password, salt) {
        try {
            const saltBuffer = salt || crypto.randomBytes(this.config.saltLength);
            const key = crypto.pbkdf2Sync(password, saltBuffer, 100000, 32, 'sha256');
            return key;
        }
        catch (error) {
            this.logger.error('Key derivation error:', error);
            throw error;
        }
    }
    timingSafeCompare(a, b) {
        try {
            const bufferA = Buffer.from(a, 'hex');
            const bufferB = Buffer.from(b, 'hex');
            return crypto.timingSafeEqual(bufferA, bufferB);
        }
        catch (error) {
            return false;
        }
    }
};
exports.EncryptionService = EncryptionService;
exports.EncryptionService = EncryptionService = EncryptionService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [])
], EncryptionService);
//# sourceMappingURL=encryption.service.js.map