import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';

interface EncryptionConfig {
  algorithm: string;
  keyDerivation: string;
  tagLength: number;
  saltLength: number;
}

@Injectable()
export class EncryptionService {
  private readonly logger = new Logger(EncryptionService.name);
  private readonly config: EncryptionConfig = {
    algorithm: 'aes-256-gcm',
    keyDerivation: 'pbkdf2',
    tagLength: 16,
    saltLength: 16,
  };

  private masterKey: Buffer;

  constructor() {
    // In production, load from environment or AWS KMS
    const keyEnv = process.env.ENCRYPTION_KEY;
    if (!keyEnv) {
      this.logger.warn('ENCRYPTION_KEY not set. Using generated key (NOT FOR PRODUCTION)');
      this.masterKey = crypto.randomBytes(32);
    } else {
      this.masterKey = Buffer.from(keyEnv, 'base64');
    }
  }

  /**
   * Encrypt data using AES-256-GCM
   */
  encrypt(plaintext: string): string {
    try {
      const iv = crypto.randomBytes(12); // GCM IV is 12 bytes
      const cipher = crypto.createCipheriv(this.config.algorithm, this.masterKey, iv) as any;

      let encrypted = cipher.update(plaintext, 'utf8', 'hex');
      encrypted += cipher.final('hex');

      const authTag = cipher.getAuthTag();

      // Format: IV:authTag:encrypted
      const result = `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
      return result;
    } catch (error) {
      this.logger.error('Encryption error:', error);
      throw error;
    }
  }

  /**
   * Decrypt data using AES-256-GCM
   */
  decrypt(ciphertext: string): string {
    try {
      const parts = ciphertext.split(':');
      if (parts.length !== 3) {
        throw new Error('Invalid ciphertext format');
      }

      const [ivHex, authTagHex, encrypted] = parts;
      const iv = Buffer.from(ivHex, 'hex');
      const authTag = Buffer.from(authTagHex, 'hex');

      const decipher = crypto.createDecipheriv(this.config.algorithm, this.masterKey, iv) as any;
      decipher.setAuthTag(authTag);

      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      return decrypted;
    } catch (error) {
      this.logger.error('Decryption error:', error);
      throw error;
    }
  }

  /**
   * Hash data using PBKDF2 (for storing sensitive values)
   */
  hashSensitiveData(data: string, salt?: Buffer): { hash: string; salt: string } {
    try {
      const saltBuffer = salt || crypto.randomBytes(this.config.saltLength);

      const hash = crypto
        .pbkdf2Sync(data, saltBuffer, 100000, 32, 'sha256')
        .toString('hex');

      return {
        hash,
        salt: saltBuffer.toString('hex'),
      };
    } catch (error) {
      this.logger.error('Hashing error:', error);
      throw error;
    }
  }

  /**
   * Verify hashed data
   */
  verifyHashedData(data: string, hash: string, salt: string): boolean {
    try {
      const saltBuffer = Buffer.from(salt, 'hex');
      const { hash: computedHash } = this.hashSensitiveData(data, saltBuffer);
      return computedHash === hash;
    } catch (error) {
      this.logger.error('Hash verification error:', error);
      return false;
    }
  }

  /**
   * Mask sensitive data (e.g., email, phone, card number)
   */
  maskEmail(email: string): string {
    const [local, domain] = email.split('@');
    const maskedLocal = local.substring(0, 2) + '*'.repeat(local.length - 2);
    return `${maskedLocal}@${domain}`;
  }

  maskPhoneNumber(phone: string): string {
    return phone.replace(/\d(?=\d{4})/g, '*');
  }

  maskCardNumber(cardNumber: string): string {
    const cleaned = cardNumber.replace(/\D/g, '');
    return '*'.repeat(12) + cleaned.slice(-4);
  }

  maskPersonalIdentifier(identifier: string): string {
    if (identifier.length <= 3) return identifier;
    return identifier.substring(0, 2) + '*'.repeat(identifier.length - 4) + identifier.slice(-2);
  }

  /**
   * Generate random secure token
   */
  generateSecureToken(length: number = 32): string {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * Encrypt sensitive fields in objects
   */
  encryptSensitiveFields<T extends Record<string, any>>(
    data: T,
    fieldsToEncrypt: (keyof T)[],
  ): T {
    const encrypted = { ...data };

    for (const field of fieldsToEncrypt) {
      if (encrypted[field] && typeof encrypted[field] === 'string') {
        encrypted[field] = this.encrypt(encrypted[field]) as any;
      }
    }

    return encrypted;
  }

  /**
   * Decrypt sensitive fields in objects
   */
  decryptSensitiveFields<T extends Record<string, any>>(
    data: T,
    fieldsToDecrypt: (keyof T)[],
  ): T {
    const decrypted = { ...data };

    for (const field of fieldsToDecrypt) {
      if (decrypted[field] && typeof decrypted[field] === 'string') {
        try {
          decrypted[field] = this.decrypt(decrypted[field]) as any;
        } catch (error) {
          this.logger.warn(`Failed to decrypt field ${String(field)}`);
          // Leave encrypted if decryption fails
        }
      }
    }

    return decrypted;
  }

  /**
   * Create deterministic encryption for searchable fields (e.g., email searches)
   */
  encryptDeterministic(plaintext: string): string {
    // Use HMAC for deterministic encryption (same input = same output)
    const hmac = crypto.createHmac('sha256', this.masterKey);
    hmac.update(plaintext);
    return hmac.digest('hex');
  }

  /**
   * Generate encryption key from password
   */
  deriveKeyFromPassword(password: string, salt?: Buffer): Buffer {
    try {
      const saltBuffer = salt || crypto.randomBytes(this.config.saltLength);

      const key = crypto.pbkdf2Sync(password, saltBuffer, 100000, 32, 'sha256');

      return key;
    } catch (error) {
      this.logger.error('Key derivation error:', error);
      throw error;
    }
  }

  /**
   * Securely compare two values (timing-safe comparison)
   */
  timingSafeCompare(a: string, b: string): boolean {
    try {
      const bufferA = Buffer.from(a, 'hex');
      const bufferB = Buffer.from(b, 'hex');
      return crypto.timingSafeEqual(bufferA, bufferB);
    } catch (error) {
      return false;
    }
  }
}
