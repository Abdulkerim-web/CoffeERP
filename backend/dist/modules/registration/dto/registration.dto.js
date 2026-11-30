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
exports.ReviewRegistrationDto = exports.CreateCustomerRegistrationDto = exports.ALLOWED_BUSINESS_TYPES = void 0;
const openapi = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const swagger_1 = require("@nestjs/swagger");
exports.ALLOWED_BUSINESS_TYPES = [
    'CAFE',
    'RESTAURANT',
    'HOTEL',
    'DISTRIBUTOR',
    'RETAILER',
    'OTHER',
];
class CreateCustomerRegistrationDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { businessName: { required: true, type: () => String, maxLength: 150 }, businessType: { required: true, type: () => String, enum: exports.ALLOWED_BUSINESS_TYPES }, tinNumber: { required: false, type: () => String, maxLength: 50 }, address: { required: true, type: () => String, maxLength: 250 }, city: { required: true, type: () => String, maxLength: 100 }, contactName: { required: true, type: () => String, maxLength: 120 }, email: { required: true, type: () => String, maxLength: 150, format: "email" }, phone: { required: true, type: () => String, maxLength: 40 }, alternatePhone: { required: false, type: () => String, maxLength: 40 }, password: { required: true, type: () => String, minLength: 8, maxLength: 100 }, confirmPassword: { required: true, type: () => String, minLength: 8, maxLength: 100 }, message: { required: false, type: () => String, maxLength: 1000 }, salesRepCode: { required: false, type: () => String, maxLength: 30 } };
    }
}
exports.CreateCustomerRegistrationDto = CreateCustomerRegistrationDto;
__decorate([
    (0, swagger_1.ApiProperty)({ example: 'Addis Roastery & Cafe' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.MaxLength)(150),
    (0, class_transformer_1.Transform)(({ value }) => (typeof value === 'string' ? value.trim() : value)),
    __metadata("design:type", String)
], CreateCustomerRegistrationDto.prototype, "businessName", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ enum: exports.ALLOWED_BUSINESS_TYPES, example: 'CAFE' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsIn)(exports.ALLOWED_BUSINESS_TYPES),
    __metadata("design:type", String)
], CreateCustomerRegistrationDto.prototype, "businessType", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ example: '0012345678' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(50),
    (0, class_transformer_1.Transform)(({ value }) => (typeof value === 'string' ? value.trim() || undefined : value)),
    __metadata("design:type", String)
], CreateCustomerRegistrationDto.prototype, "tinNumber", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ example: 'Bole Sub-City, Woreda 03, House 120' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.MaxLength)(250),
    (0, class_transformer_1.Transform)(({ value }) => (typeof value === 'string' ? value.trim() : value)),
    __metadata("design:type", String)
], CreateCustomerRegistrationDto.prototype, "address", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ example: 'Addis Ababa' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.MaxLength)(100),
    (0, class_transformer_1.Transform)(({ value }) => (typeof value === 'string' ? value.trim() : value)),
    __metadata("design:type", String)
], CreateCustomerRegistrationDto.prototype, "city", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ example: 'Abebe Bikila' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.MaxLength)(120),
    (0, class_transformer_1.Transform)(({ value }) => (typeof value === 'string' ? value.trim() : value)),
    __metadata("design:type", String)
], CreateCustomerRegistrationDto.prototype, "contactName", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ example: 'orders@addiscafe.et' }),
    (0, class_validator_1.IsEmail)(),
    (0, class_validator_1.MaxLength)(150),
    (0, class_transformer_1.Transform)(({ value }) => (typeof value === 'string' ? value.toLowerCase().trim() : value)),
    __metadata("design:type", String)
], CreateCustomerRegistrationDto.prototype, "email", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ example: '+251911223344' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.MaxLength)(40),
    (0, class_transformer_1.Transform)(({ value }) => (typeof value === 'string' ? value.trim() : value)),
    __metadata("design:type", String)
], CreateCustomerRegistrationDto.prototype, "phone", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ example: '+251911998877' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(40),
    (0, class_transformer_1.Transform)(({ value }) => (typeof value === 'string' ? value.trim() || undefined : value)),
    __metadata("design:type", String)
], CreateCustomerRegistrationDto.prototype, "alternatePhone", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ minLength: 8 }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(8),
    (0, class_validator_1.MaxLength)(100),
    __metadata("design:type", String)
], CreateCustomerRegistrationDto.prototype, "password", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ minLength: 8 }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(8),
    (0, class_validator_1.MaxLength)(100),
    __metadata("design:type", String)
], CreateCustomerRegistrationDto.prototype, "confirmPassword", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ example: 'Looking to order 50kg roasted beans weekly.' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(1000),
    (0, class_transformer_1.Transform)(({ value }) => (typeof value === 'string' ? value.trim() || undefined : value)),
    __metadata("design:type", String)
], CreateCustomerRegistrationDto.prototype, "message", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ example: 'SR-003', description: 'Optional Sales Representative ID if introduced by a rep' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(30),
    (0, class_transformer_1.Transform)(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() || undefined : value)),
    __metadata("design:type", String)
], CreateCustomerRegistrationDto.prototype, "salesRepCode", void 0);
class ReviewRegistrationDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { notes: { required: false, type: () => String, maxLength: 500 } };
    }
}
exports.ReviewRegistrationDto = ReviewRegistrationDto;
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ example: 'Verified TIN and business license.' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], ReviewRegistrationDto.prototype, "notes", void 0);
//# sourceMappingURL=registration.dto.js.map