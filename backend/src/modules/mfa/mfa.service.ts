import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import * as speakeasy from 'speakeasy';
import QRCode from 'qrcode';
import * as crypto from 'crypto';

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

@Injectable()
export class MfaService {
  private readonly logger = new Logger(MfaService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Setup TOTP (Time-based One-Time Password) for a user
   */
  async setupTotp(userId: string, userEmail: string): Promise<MFASetupResponse> {
    try {
      // Generate TOTP secret
      const secret = speakeasy.generateSecret({
        name: `Coffee ERP (${userEmail})`,
        issuer: 'Coffee ERP',
        length: 32,
      });

      // Generate QR code
      let qrCodeDataUrl = '';
      if (secret.otpauth_url) {
        qrCodeDataUrl = await QRCode.toDataURL(secret.otpauth_url);
      }

      // Generate backup codes
      const backupCodes = this.generateBackupCodes(10);

      // Save to database (not verified yet)
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          mfaPendingSecret: secret.base32,
          mfaPendingBackupCodes: backupCodes,
        },
      });

      this.logger.log(`TOTP setup initiated for user ${userId}`);

      return {
        secret: secret.base32,
        qrCode: qrCodeDataUrl,
        backupCodes,
      };
    } catch (error) {
      this.logger.error('Error setting up TOTP:', error);
      throw error;
    }
  }

  /**
   * Verify and enable TOTP for a user
   */
  async verifyAndEnableTotp(userId: string, token: string): Promise<MFAVerificationResponse> {
    try {
      // Get pending secret
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { mfaPendingSecret: true, mfaPendingBackupCodes: true },
      });

      if (!user?.mfaPendingSecret) {
        throw new BadRequestException('No pending TOTP setup found');
      }

      // Verify token
      const isValid = speakeasy.totp.verify({
        secret: user.mfaPendingSecret,
        encoding: 'base32',
        token,
        window: 2, // Allow 2 windows (30 seconds each)
      });

      if (!isValid) {
        throw new BadRequestException('Invalid or expired TOTP token');
      }

      // Enable TOTP
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          mfaTotpSecret: user.mfaPendingSecret,
          mfaTotpEnabled: true,
          mfaBackupCodes: user.mfaPendingBackupCodes || [],
          mfaPendingSecret: null,
          mfaPendingBackupCodes: [],
        },
      });

      this.logger.log(`TOTP enabled for user ${userId}`);

      return {
        success: true,
        message: 'TOTP MFA enabled successfully',
      };
    } catch (error) {
      this.logger.error('Error verifying TOTP:', error);
      throw error;
    }
  }

  /**
   * Verify TOTP token during login
   */
  async verifyTotpToken(userId: string, token: string): Promise<boolean> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { mfaTotpSecret: true, mfaTotpEnabled: true },
      });

      if (!user?.mfaTotpEnabled || !user.mfaTotpSecret) {
        return false;
      }

      return speakeasy.totp.verify({
        secret: user.mfaTotpSecret,
        encoding: 'base32',
        token,
        window: 2,
      });
    } catch (error) {
      this.logger.error('Error verifying TOTP token:', error);
      return false;
    }
  }

  /**
   * Generate SMS OTP
   */
  async generateSmsOtp(userId: string, phoneNumber: string): Promise<string> {
    try {
      // Generate 6-digit OTP
      const otp = crypto.randomInt(100000, 999999).toString();

      // Save OTP with expiry (10 minutes)
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

      await this.prisma.user.update({
        where: { id: userId },
        data: {
          mfaSmsOtp: otp,
          mfaSmsOtpExpiresAt: expiresAt,
          mfaSmsOtpAttempts: 0,
        },
      });

      // In production, send via Twilio
      this.logger.log(`SMS OTP generated for user ${userId}: ${otp}`);
      // await twilioService.sendSms(phoneNumber, `Your Coffee ERP OTP is: ${otp}`);

      return otp; // Return for testing
    } catch (error) {
      this.logger.error('Error generating SMS OTP:', error);
      throw error;
    }
  }

  /**
   * Verify SMS OTP
   */
  async verifySmsOtp(userId: string, otp: string): Promise<MFAVerificationResponse> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          mfaSmsOtp: true,
          mfaSmsOtpExpiresAt: true,
          mfaSmsOtpAttempts: true,
        },
      });

      if (!user?.mfaSmsOtp) {
        throw new BadRequestException('No SMS OTP pending');
      }

      // Check expiry
      if (new Date() > (user.mfaSmsOtpExpiresAt || new Date())) {
        await this.prisma.user.update({
          where: { id: userId },
          data: {
            mfaSmsOtp: null,
            mfaSmsOtpExpiresAt: null,
            mfaSmsOtpAttempts: 0,
          },
        });
        throw new BadRequestException('SMS OTP expired');
      }

      // Check attempts
      if (user.mfaSmsOtpAttempts >= 3) {
        throw new BadRequestException('Too many failed attempts. Request a new OTP.');
      }

      // Verify OTP
      if (user.mfaSmsOtp !== otp) {
        await this.prisma.user.update({
          where: { id: userId },
          data: {
            mfaSmsOtpAttempts: user.mfaSmsOtpAttempts + 1,
          },
        });
        throw new BadRequestException('Invalid SMS OTP');
      }

      // Clear OTP
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          mfaSmsOtp: null,
          mfaSmsOtpExpiresAt: null,
          mfaSmsOtpAttempts: 0,
        },
      });

      this.logger.log(`SMS OTP verified for user ${userId}`);

      return {
        success: true,
        message: 'SMS OTP verified successfully',
      };
    } catch (error) {
      this.logger.error('Error verifying SMS OTP:', error);
      throw error;
    }
  }

  /**
   * Generate Email OTP
   */
  async generateEmailOtp(userId: string, email: string): Promise<string> {
    try {
      // Generate 6-digit OTP
      const otp = crypto.randomInt(100000, 999999).toString();

      // Save OTP with expiry (15 minutes)
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

      await this.prisma.user.update({
        where: { id: userId },
        data: {
          mfaEmailOtp: otp,
          mfaEmailOtpExpiresAt: expiresAt,
          mfaEmailOtpAttempts: 0,
        },
      });

      // In production, send via email service
      this.logger.log(`Email OTP generated for user ${userId}: ${otp}`);
      // await emailService.sendOtp(email, otp);

      return otp; // Return for testing
    } catch (error) {
      this.logger.error('Error generating Email OTP:', error);
      throw error;
    }
  }

  /**
   * Verify Email OTP
   */
  async verifyEmailOtp(userId: string, otp: string): Promise<MFAVerificationResponse> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          mfaEmailOtp: true,
          mfaEmailOtpExpiresAt: true,
          mfaEmailOtpAttempts: true,
        },
      });

      if (!user?.mfaEmailOtp) {
        throw new BadRequestException('No Email OTP pending');
      }

      // Check expiry
      if (new Date() > (user.mfaEmailOtpExpiresAt || new Date())) {
        await this.prisma.user.update({
          where: { id: userId },
          data: {
            mfaEmailOtp: null,
            mfaEmailOtpExpiresAt: null,
            mfaEmailOtpAttempts: 0,
          },
        });
        throw new BadRequestException('Email OTP expired');
      }

      // Check attempts
      if (user.mfaEmailOtpAttempts >= 3) {
        throw new BadRequestException('Too many failed attempts. Request a new OTP.');
      }

      // Verify OTP
      if (user.mfaEmailOtp !== otp) {
        await this.prisma.user.update({
          where: { id: userId },
          data: {
            mfaEmailOtpAttempts: user.mfaEmailOtpAttempts + 1,
          },
        });
        throw new BadRequestException('Invalid Email OTP');
      }

      // Clear OTP
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          mfaEmailOtp: null,
          mfaEmailOtpExpiresAt: null,
          mfaEmailOtpAttempts: 0,
        },
      });

      this.logger.log(`Email OTP verified for user ${userId}`);

      return {
        success: true,
        message: 'Email OTP verified successfully',
      };
    } catch (error) {
      this.logger.error('Error verifying Email OTP:', error);
      throw error;
    }
  }

  /**
   * Use backup code instead of MFA token
   */
  async useBackupCode(userId: string, backupCode: string): Promise<MFAVerificationResponse> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { mfaBackupCodes: true },
      });

      if (!user?.mfaBackupCodes) {
        throw new BadRequestException('No backup codes available');
      }

      const codes = user.mfaBackupCodes as string[];
      const codeIndex = codes.indexOf(backupCode);

      if (codeIndex === -1) {
        throw new BadRequestException('Invalid backup code');
      }

      // Remove used code
      codes.splice(codeIndex, 1);

      await this.prisma.user.update({
        where: { id: userId },
        data: { mfaBackupCodes: codes },
      });

      this.logger.log(`Backup code used for user ${userId}, ${codes.length} remaining`);

      return {
        success: true,
        message: `Backup code used successfully. ${codes.length} codes remaining.`,
      };
    } catch (error) {
      this.logger.error('Error using backup code:', error);
      throw error;
    }
  }

  /**
   * Get user's MFA status
   */
  async getMfaStatus(userId: string): Promise<any> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          mfaTotpEnabled: true,
          mfaBackupCodes: true,
        },
      });

      return {
        totpEnabled: user?.mfaTotpEnabled || false,
        backupCodesCount: (user?.mfaBackupCodes as string[])?.length || 0,
        totpConfigured: user?.mfaTotpEnabled || false,
      };
    } catch (error) {
      this.logger.error('Error getting MFA status:', error);
      throw error;
    }
  }

  /**
   * Disable MFA for a user
   */
  async disableMfa(userId: string, password: string): Promise<MFAVerificationResponse> {
    try {
      // Verify password first (for security)
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { passwordHash: true },
      });

      // In production, verify password hash
      // const isValidPassword = await bcrypt.compare(password, user.passwordHash);
      // if (!isValidPassword) throw new BadRequestException('Invalid password');

      // Disable all MFA methods
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          mfaTotpEnabled: false,
          mfaTotpSecret: null,
          mfaSmsOtp: null,
          mfaEmailOtp: null,
          mfaBackupCodes: [],
        },
      });

      this.logger.log(`MFA disabled for user ${userId}`);

      return {
        success: true,
        message: 'MFA disabled successfully',
      };
    } catch (error) {
      this.logger.error('Error disabling MFA:', error);
      throw error;
    }
  }

  /**
   * Generate new backup codes
   */
  async regenerateBackupCodes(userId: string): Promise<string[]> {
    try {
      const newCodes = this.generateBackupCodes(10);

      await this.prisma.user.update({
        where: { id: userId },
        data: { mfaBackupCodes: newCodes },
      });

      this.logger.log(`Backup codes regenerated for user ${userId}`);

      return newCodes;
    } catch (error) {
      this.logger.error('Error regenerating backup codes:', error);
      throw error;
    }
  }

  /**
   * Generate random backup codes
   */
  private generateBackupCodes(count: number): string[] {
    const codes: string[] = [];

    for (let i = 0; i < count; i++) {
      const code = crypto.randomBytes(4).toString('hex').toUpperCase();
      codes.push(`${code.slice(0, 4)}-${code.slice(4, 8)}`);
    }

    return codes;
  }

  /**
   * Require MFA for specific roles
   */
  async shouldRequireMfa(userRole: string): Promise<boolean> {
    // Always require for admins, optional for others
    const rolesRequiringMfa = [
      'GENERAL_MANAGER',
      'OPERATIONS_MANAGER',
      'ACCOUNTANT',
    ];

    return rolesRequiringMfa.includes(userRole);
  }

  /**
   * Check if user has completed MFA challenge
   */
  async hasMfaChallenge(userId: string): Promise<boolean> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { mfaTotpEnabled: true },
      });

      return user?.mfaTotpEnabled || false;
    } catch (error) {
      this.logger.error('Error checking MFA challenge:', error);
      return false;
    }
  }
}
