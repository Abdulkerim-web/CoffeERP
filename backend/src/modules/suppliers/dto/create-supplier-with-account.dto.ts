import { IsString, IsEmail, IsOptional, IsArray, IsBoolean, MinLength, Matches } from 'class-validator';

export class CreateSupplierWithAccountDto {
  @IsString()
  name: string;

  @IsString()
  @IsOptional()
  contactPerson?: string;

  @IsEmail()
  email: string;

  @IsString()
  phone: string;

  @IsString()
  @IsOptional()
  address?: string;

  @IsString()
  @IsOptional()
  region?: string;

  @IsString()
  @IsOptional()
  taxId?: string;

  @IsString()
  @IsOptional()
  tinNumber?: string;

  @IsString()
  @IsOptional()
  registrationNo?: string;

  @IsString()
  @IsOptional()
  businessType?: string;

  @IsString()
  @IsOptional()
  bankName?: string;

  @IsString()
  @IsOptional()
  bankAccountNo?: string;

  @IsArray()
  @IsOptional()
  origins?: string[];

  @IsString()
  @IsOptional()
  notes?: string;

  // Account credentials
  @IsBoolean()
  createAccount: boolean;

  @IsString()
  @MinLength(4, { message: 'Username must be at least 4 characters' })
  @Matches(/^[a-zA-Z0-9@._-]+$/, {
    message: 'Username can only contain letters, numbers, @, dots, underscores, and hyphens',
  })
  username: string;

  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  password: string;
}
