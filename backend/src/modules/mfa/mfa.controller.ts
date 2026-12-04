import { Controller, Post, Get, Body, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { MfaService } from './mfa.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('MFA')
@ApiBearerAuth()
@Controller({ path: 'mfa', version: '1' })
export class MfaController {
  constructor(private readonly mfaService: MfaService) {}

  /**
   * Setup TOTP MFA
   */
  @Post('/totp/setup')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Setup TOTP MFA' })
  async setupTotp(@CurrentUser() user: any): Promise<any> {
    const setup = await this.mfaService.setupTotp(user.id, user.email);

    return {
      success: true,
      data: {
        secret: setup.secret,
        qrCode: setup.qrCode,
        backupCodes: setup.backupCodes,
      },
      message: 'TOTP setup initiated. Scan QR code with authenticator app.',
    };
  }

  /**
   * Verify and enable TOTP
   */
  @Post('/totp/verify')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify and enable TOTP' })
  async verifyTotp(
    @CurrentUser() user: any,
    @Body('token') token: string,
  ): Promise<any> {
    const result = await this.mfaService.verifyAndEnableTotp(user.id, token);

    return {
      success: result.success,
      data: null,
      message: result.message,
    };
  }

  /**
   * Verify TOTP during login (authenticated second-factor verification).
   *
   * Security fix: Requires JwtAuthGuard + ThrottlerGuard and derives userId from
   * the authenticated JWT (@CurrentUser) instead of trusting a body-supplied userId.
   */
  @Post('/totp/verify-login')
  @UseGuards(JwtAuthGuard, ThrottlerGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify TOTP during login' })
  async verifyTotpLogin(
    @CurrentUser() user: any,
    @Body('token') token: string,
  ): Promise<any> {
    const isValid = await this.mfaService.verifyTotpToken(user.id, token);

    if (!isValid) {
      return {
        success: false,
        data: null,
        message: 'Invalid or expired TOTP token',
      };
    }

    return {
      success: true,
      data: null,
      message: 'TOTP verified successfully',
    };
  }

  /**
   * Generate SMS OTP
   */
  @Post('/sms/generate')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Generate SMS OTP' })
  async generateSmsOtp(
    @CurrentUser() user: any,
    @Body('phoneNumber') phoneNumber: string,
  ): Promise<any> {
    // OTP is generated and sent via SMS channel; it is NOT returned in the response.
    await this.mfaService.generateSmsOtp(user.id, phoneNumber);

    return {
      success: true,
      data: null, // OTP removed from response — delivered via SMS only
      message: 'SMS OTP sent to your phone',
    };
  }

  /**
   * Verify SMS OTP
   */
  @Post('/sms/verify')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify SMS OTP' })
  async verifySmsOtp(
    @CurrentUser() user: any,
    @Body('otp') otp: string,
  ): Promise<any> {
    const result = await this.mfaService.verifySmsOtp(user.id, otp);

    return {
      success: result.success,
      data: null,
      message: result.message,
    };
  }

  /**
   * Generate Email OTP
   */
  @Post('/email/generate')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Generate Email OTP' })
  async generateEmailOtp(
    @CurrentUser() user: any,
  ): Promise<any> {
    // OTP is generated and sent via email channel; it is NOT returned in the response.
    await this.mfaService.generateEmailOtp(user.id, user.email);

    return {
      success: true,
      data: null, // OTP removed from response — delivered via email only
      message: 'Email OTP sent to your email address',
    };
  }

  /**
   * Verify Email OTP
   */
  @Post('/email/verify')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify Email OTP' })
  async verifyEmailOtp(
    @CurrentUser() user: any,
    @Body('otp') otp: string,
  ): Promise<any> {
    const result = await this.mfaService.verifyEmailOtp(user.id, otp);

    return {
      success: result.success,
      data: null,
      message: result.message,
    };
  }

  /**
   * Use backup code
   */
  @Post('/backup-code/use')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Use backup code' })
  async useBackupCode(
    @CurrentUser() user: any,
    @Body('code') code: string,
  ): Promise<any> {
    const result = await this.mfaService.useBackupCode(user.id, code);

    return {
      success: result.success,
      data: null,
      message: result.message,
    };
  }

  /**
   * Get MFA status
   */
  @Get('/status')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get MFA status' })
  async getMfaStatus(@CurrentUser() user: any): Promise<any> {
    const status = await this.mfaService.getMfaStatus(user.id);

    return {
      success: true,
      data: status,
      message: 'MFA status retrieved',
    };
  }

  /**
   * Disable MFA
   */
  @Post('/disable')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Disable MFA' })
  async disableMfa(
    @CurrentUser() user: any,
    @Body('password') password: string,
  ): Promise<any> {
    const result = await this.mfaService.disableMfa(user.id, password);

    return {
      success: result.success,
      data: null,
      message: result.message,
    };
  }

  /**
   * Regenerate backup codes
   */
  @Post('/backup-codes/regenerate')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Regenerate backup codes' })
  async regenerateBackupCodes(
    @CurrentUser() user: any,
  ): Promise<any> {
    const codes = await this.mfaService.regenerateBackupCodes(user.id);

    return {
      success: true,
      data: { codes },
      message: 'Backup codes regenerated. Store them safely.',
    };
  }
}
