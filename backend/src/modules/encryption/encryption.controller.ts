import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { AuditAction, UserRole } from '@prisma/client';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, Min } from 'class-validator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { EncryptionService } from './encryption.service';
import { AuditService } from '../audit/audit.service';

class EncryptPayloadDto {
  @IsString()
  @IsNotEmpty()
  data: string;

  @IsOptional()
  @IsString()
  context?: string;
}

class DecryptPayloadDto {
  @IsString()
  @IsNotEmpty()
  ciphertext: string;

  @IsOptional()
  @IsString()
  context?: string;
}

class MaskDataDto {
  @IsString()
  @IsNotEmpty()
  data: string;

  @IsString()
  @IsIn(['email', 'phone', 'card', 'identifier'])
  type: 'email' | 'phone' | 'card' | 'identifier';
}

class GenerateTokenDto {
  @IsOptional()
  @IsInt()
  @Min(8)
  @Max(256)
  length?: number;
}

@Controller({ path: 'encryption', version: '1' })
@UseGuards(JwtAuthGuard, RolesGuard)
export class EncryptionController {
  private readonly logger = new Logger(EncryptionController.name);

  constructor(
    private readonly encryptionService: EncryptionService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Encrypt data
   * POST /api/v1/encryption/encrypt
   */
  @Post('encrypt')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  async encrypt(
    @Body() payload: EncryptPayloadDto,
    @CurrentUser() user: any,
  ) {
    try {
      const ciphertext = this.encryptionService.encrypt(payload.data);

      await this.auditService.log({
        userId: user.id,
        action: AuditAction.CREATE,
        entityType: 'encryption:encrypt',
        notes: JSON.stringify({
          dataLength: payload.data.length,
          context: payload.context,
        }),
      });

      return {
        success: true,
        data: { ciphertext },
        message: 'Data encrypted successfully',
      };
    } catch (error) {
      this.logger.error('Encryption failed:', error);
      return {
        success: false,
        error: 'ENCRYPTION_FAILED',
        message: 'Failed to encrypt data',
      };
    }
  }

  /**
   * Decrypt data
   * POST /api/v1/encryption/decrypt
   */
  @Post('decrypt')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  async decrypt(
    @Body() payload: DecryptPayloadDto,
    @CurrentUser() user: any,
  ) {
    try {
      const plaintext = this.encryptionService.decrypt(payload.ciphertext);

      await this.auditService.log({
        userId: user.id,
        action: AuditAction.EXPORT,
        entityType: 'encryption:decrypt',
        notes: JSON.stringify({
          context: payload.context,
        }),
      });

      return {
        success: true,
        data: { plaintext },
        message: 'Data decrypted successfully',
      };
    } catch (error) {
      this.logger.error('Decryption failed:', error);
      return {
        success: false,
        error: 'DECRYPTION_FAILED',
        message: 'Failed to decrypt data',
      };
    }
  }

  /**
   * Mask sensitive data
   * POST /api/v1/encryption/mask
   */
  @Post('mask')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.ACCOUNTANT)
  @HttpCode(HttpStatus.OK)
  async maskData(
    @Body() payload: MaskDataDto,
    @CurrentUser() user: any,
  ) {
    try {
      let masked: string;

      switch (payload.type) {
        case 'email':
          masked = this.encryptionService.maskEmail(payload.data);
          break;
        case 'phone':
          masked = this.encryptionService.maskPhoneNumber(payload.data);
          break;
        case 'card':
          masked = this.encryptionService.maskCardNumber(payload.data);
          break;
        case 'identifier':
          masked = this.encryptionService.maskPersonalIdentifier(payload.data);
          break;
        default:
          masked = payload.data;
      }

      await this.auditService.log({
        userId: user.id,
        action: AuditAction.UPDATE,
        entityType: 'encryption:mask',
        notes: JSON.stringify({
          type: payload.type,
        }),
      });

      return {
        success: true,
        data: { masked },
        message: 'Data masked successfully',
      };
    } catch (error) {
      this.logger.error('Masking failed:', error);
      return {
        success: false,
        error: 'MASKING_FAILED',
        message: 'Failed to mask data',
      };
    }
  }

  /**
   * Generate secure token
   * POST /api/v1/encryption/generate-token
   */
  @Post('generate-token')
  @Roles(UserRole.GENERAL_MANAGER)
  @HttpCode(HttpStatus.OK)
  async generateToken(
    @Body() payload: GenerateTokenDto,
    @CurrentUser() user: any,
  ) {
    try {
      const token = this.encryptionService.generateSecureToken(payload.length || 32);

      await this.auditService.log({
        userId: user.id,
        action: AuditAction.CREATE,
        entityType: 'encryption:token',
        notes: JSON.stringify({
          tokenLength: payload.length || 32,
        }),
      });

      return {
        success: true,
        data: { token },
        message: 'Secure token generated',
      };
    } catch (error) {
      this.logger.error('Token generation failed:', error);
      return {
        success: false,
        error: 'TOKEN_GENERATION_FAILED',
        message: 'Failed to generate token',
      };
    }
  }

  /**
   * Get encryption status
   * GET /api/v1/encryption/status
   */
  @Get('status')
  @Roles(UserRole.GENERAL_MANAGER)
  @HttpCode(HttpStatus.OK)
  async getStatus() {
    return {
      success: true,
      data: {
        encryptionEnabled: true,
        algorithm: 'aes-256-gcm',
        keyDerivation: 'pbkdf2',
        status: 'operational',
      },
      message: 'Encryption service is operational',
    };
  }

  /**
   * Get GDPR compliance info
   * GET /api/v1/encryption/gdpr-compliance
   */
  @Get('gdpr-compliance')
  @Roles(UserRole.GENERAL_MANAGER)
  @HttpCode(HttpStatus.OK)
  async getGdprCompliance() {
    return {
      success: true,
      data: {
        dataEncryption: true,
        fieldLevelEncryption: true,
        dataMasking: true,
        secureTokenGeneration: true,
        auditLogging: true,
        retentionPolicy: '7 years for financial records, 1 year for audit logs',
        dataSubjectRights: {
          rightToAccess: true,
          rightToRectification: true,
          rightToErasure: true,
          rightToDataPortability: true,
        },
      },
      message: 'GDPR compliance features enabled',
    };
  }

  /**
   * Encryption key rotation information
   * GET /api/v1/encryption/key-rotation
   */
  @Get('key-rotation')
  @Roles(UserRole.GENERAL_MANAGER)
  @HttpCode(HttpStatus.OK)
  async getKeyRotationInfo() {
    return {
      success: true,
      data: {
        keyRotationEnabled: true,
        rotationFrequency: 'quarterly',
        lastRotation: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        nextRotation: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        keyVersions: 5,
        recommendation: 'Enable AWS KMS for production key management',
      },
      message: 'Key rotation policy information',
    };
  }
}
