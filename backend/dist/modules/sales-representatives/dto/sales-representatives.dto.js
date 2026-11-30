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
Object.defineProperty(exports, "__esModule", { value: true });
exports.CorrectCustomerAttributionDto = exports.UpdateSalesRepStatusDto = exports.UpdateSalesRepDto = exports.CreateSalesRepDto = void 0;
const openapi = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const swagger_1 = require("@nestjs/swagger");
class CreateSalesRepDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { fullName: { required: true, type: () => String, maxLength: 150 }, phone: { required: true, type: () => String, maxLength: 40 }, username: { required: true, type: () => String, minLength: 3, maxLength: 40, pattern: "^[a-zA-Z0-9._-]+$" }, password: { required: true, type: () => String, minLength: 8, maxLength: 100 }, confirmPassword: { required: true, type: () => String, minLength: 8, maxLength: 100 }, additionalContact: { required: false, type: () => String, maxLength: 100 }, address: { required: false, type: () => String, maxLength: 250 }, notes: { required: false, type: () => String, maxLength: 1000 } };
    }
}
exports.CreateSalesRepDto = CreateSalesRepDto;
__decorate([
    (0, swagger_1.ApiProperty)({ example: 'Hana Mohammed' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.MaxLength)(150),
    (0, class_transformer_1.Transform)(({ value }) => (typeof value === 'string' ? value.trim() : value)),
    __metadata("design:type", String)
], CreateSalesRepDto.prototype, "fullName", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ example: '+251911223344' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.MaxLength)(40),
    (0, class_transformer_1.Transform)(({ value }) => (typeof value === 'string' ? value.trim() : value)),
    __metadata("design:type", String)
], CreateSalesRepDto.prototype, "phone", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ example: 'hana.rep', description: 'Unique login username for the sales representative' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.MinLength)(3),
    (0, class_validator_1.MaxLength)(40),
    (0, class_validator_1.Matches)(/^[a-zA-Z0-9._-]+$/, {
        message: 'Username may only contain letters, numbers, dots, underscores, and hyphens.',
    }),
    (0, class_transformer_1.Transform)(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value)),
    __metadata("design:type", String)
], CreateSalesRepDto.prototype, "username", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ minLength: 8 }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.MinLength)(8),
    (0, class_validator_1.MaxLength)(100),
    __metadata("design:type", String)
], CreateSalesRepDto.prototype, "password", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ minLength: 8 }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.MinLength)(8),
    (0, class_validator_1.MaxLength)(100),
    __metadata("design:type", String)
], CreateSalesRepDto.prototype, "confirmPassword", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ example: '+251922334455' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(100),
    (0, class_transformer_1.Transform)(({ value }) => (typeof value === 'string' ? value.trim() || undefined : value)),
    __metadata("design:type", String)
], CreateSalesRepDto.prototype, "additionalContact", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ example: 'Bole Sub-City, Addis Ababa' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(250),
    (0, class_transformer_1.Transform)(({ value }) => (typeof value === 'string' ? value.trim() || undefined : value)),
    __metadata("design:type", String)
], CreateSalesRepDto.prototype, "address", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ example: 'Covers Bole & Kazanchis cafes' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(1000),
    (0, class_transformer_1.Transform)(({ value }) => (typeof value === 'string' ? value.trim() || undefined : value)),
    __metadata("design:type", String)
], CreateSalesRepDto.prototype, "notes", void 0);
class UpdateSalesRepDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { fullName: { required: false, type: () => String, maxLength: 150 }, phone: { required: false, type: () => String, maxLength: 40 }, additionalContact: { required: false, type: () => String, nullable: true, maxLength: 100 }, address: { required: false, type: () => String, nullable: true, maxLength: 250 }, notes: { required: false, type: () => String, nullable: true, maxLength: 1000 } };
    }
}
exports.UpdateSalesRepDto = UpdateSalesRepDto;
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ example: 'Hana Mohammed' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.MaxLength)(150),
    (0, class_transformer_1.Transform)(({ value }) => (typeof value === 'string' ? value.trim() : value)),
    __metadata("design:type", String)
], UpdateSalesRepDto.prototype, "fullName", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ example: '+251911223344' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.MaxLength)(40),
    (0, class_transformer_1.Transform)(({ value }) => (typeof value === 'string' ? value.trim() : value)),
    __metadata("design:type", String)
], UpdateSalesRepDto.prototype, "phone", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(100),
    (0, class_transformer_1.Transform)(({ value }) => (typeof value === 'string' ? value.trim() || null : value)),
    __metadata("design:type", Object)
], UpdateSalesRepDto.prototype, "additionalContact", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(250),
    (0, class_transformer_1.Transform)(({ value }) => (typeof value === 'string' ? value.trim() || null : value)),
    __metadata("design:type", Object)
], UpdateSalesRepDto.prototype, "address", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(1000),
    (0, class_transformer_1.Transform)(({ value }) => (typeof value === 'string' ? value.trim() || null : value)),
    __metadata("design:type", Object)
], UpdateSalesRepDto.prototype, "notes", void 0);
class UpdateSalesRepStatusDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { status: { required: true, enum: ["ACTIVE", "INACTIVE"], enum: ['ACTIVE', 'INACTIVE'] }, reason: { required: false, type: () => String, maxLength: 500 } };
    }
}
exports.UpdateSalesRepStatusDto = UpdateSalesRepStatusDto;
__decorate([
    (0, swagger_1.ApiProperty)({ enum: ['ACTIVE', 'INACTIVE'] }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsIn)(['ACTIVE', 'INACTIVE']),
    __metadata("design:type", String)
], UpdateSalesRepStatusDto.prototype, "status", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ example: 'Representative resigned' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], UpdateSalesRepStatusDto.prototype, "reason", void 0);
class CorrectCustomerAttributionDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { salesRepresentativeId: { required: false, type: () => String, nullable: true, format: "uuid" }, reason: { required: true, type: () => String, maxLength: 500 } };
    }
}
exports.CorrectCustomerAttributionDto = CorrectCustomerAttributionDto;
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'SalesRepresentative UUID, or null to set as Direct Customer' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", Object)
], CorrectCustomerAttributionDto.prototype, "salesRepresentativeId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ example: 'Customer entered wrong referral code during registration' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.MaxLength)(500),
    (0, class_transformer_1.Transform)(({ value }) => (typeof value === 'string' ? value.trim() : value)),
    __metadata("design:type", String)
], CorrectCustomerAttributionDto.prototype, "reason", void 0);
//# sourceMappingURL=sales-representatives.dto.js.map