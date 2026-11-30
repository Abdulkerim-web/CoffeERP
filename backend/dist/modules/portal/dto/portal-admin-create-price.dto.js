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
exports.PortalAdminToggleAccessDto = exports.PortalAdminCreateUserDto = exports.PortalAdminUpdatePriceDto = exports.PortalAdminCreatePriceDto = void 0;
const openapi = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const swagger_1 = require("@nestjs/swagger");
class PortalAdminCreatePriceDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { originId: { required: true, type: () => String }, productCategory: { required: true, type: () => String, enum: ['RAW', 'ROASTED'] }, roastLevel: { required: false, type: () => String, enum: ['LIGHT', 'MEDIUM', 'MEDIUM_DARK', 'DARK'] }, productForm: { required: false, type: () => String, enum: ['WHOLE_BEAN', 'GROUND'] }, packagingTier: { required: false, type: () => String, enum: ['BRANDED', 'TRANSPARENT'] }, pricePerKg: { required: true, type: () => Number, minimum: 0.01 }, isActive: { required: false, type: () => Boolean }, effectiveFrom: { required: false, type: () => String } };
    }
}
exports.PortalAdminCreatePriceDto = PortalAdminCreatePriceDto;
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'CoffeeOrigin ID' }),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], PortalAdminCreatePriceDto.prototype, "originId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ enum: ['RAW', 'ROASTED'] }),
    (0, class_validator_1.IsIn)(['RAW', 'ROASTED']),
    __metadata("design:type", String)
], PortalAdminCreatePriceDto.prototype, "productCategory", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ enum: ['LIGHT', 'MEDIUM', 'MEDIUM_DARK', 'DARK'] }),
    (0, class_validator_1.ValidateIf)((o) => o.productCategory === 'ROASTED'),
    (0, class_validator_1.IsIn)(['LIGHT', 'MEDIUM', 'MEDIUM_DARK', 'DARK'], {
        message: 'Roast level (LIGHT, MEDIUM, MEDIUM_DARK, DARK) is required for ROASTED coffee.',
    }),
    __metadata("design:type", String)
], PortalAdminCreatePriceDto.prototype, "roastLevel", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ enum: ['WHOLE_BEAN', 'GROUND'] }),
    (0, class_validator_1.ValidateIf)((o) => o.productCategory === 'ROASTED'),
    (0, class_validator_1.IsIn)(['WHOLE_BEAN', 'GROUND'], {
        message: 'Product form (WHOLE_BEAN, GROUND) is required for ROASTED coffee.',
    }),
    __metadata("design:type", String)
], PortalAdminCreatePriceDto.prototype, "productForm", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ enum: ['BRANDED', 'TRANSPARENT'] }),
    (0, class_validator_1.ValidateIf)((o) => o.productCategory === 'ROASTED'),
    (0, class_validator_1.IsIn)(['BRANDED', 'TRANSPARENT'], {
        message: 'Packaging type (BRANDED, TRANSPARENT) is required for ROASTED coffee.',
    }),
    __metadata("design:type", String)
], PortalAdminCreatePriceDto.prototype, "packagingTier", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Price per kg in ETB', minimum: 0.01 }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0.01),
    __metadata("design:type", Number)
], PortalAdminCreatePriceDto.prototype, "pricePerKg", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], PortalAdminCreatePriceDto.prototype, "isActive", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'Optional effective start date (ISO 8601)' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], PortalAdminCreatePriceDto.prototype, "effectiveFrom", void 0);
class PortalAdminUpdatePriceDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { pricePerKg: { required: false, type: () => Number, minimum: 0.01 }, isActive: { required: false, type: () => Boolean }, effectiveFrom: { required: false, type: () => String } };
    }
}
exports.PortalAdminUpdatePriceDto = PortalAdminUpdatePriceDto;
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0.01),
    __metadata("design:type", Number)
], PortalAdminUpdatePriceDto.prototype, "pricePerKg", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], PortalAdminUpdatePriceDto.prototype, "isActive", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'Optional effective start date (ISO 8601)' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], PortalAdminUpdatePriceDto.prototype, "effectiveFrom", void 0);
class PortalAdminCreateUserDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { email: { required: true, type: () => String }, name: { required: true, type: () => String }, phone: { required: false, type: () => String }, password: { required: true, type: () => String } };
    }
}
exports.PortalAdminCreateUserDto = PortalAdminCreateUserDto;
__decorate([
    (0, swagger_1.ApiProperty)({ example: 'buyer@cafename.et' }),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], PortalAdminCreateUserDto.prototype, "email", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ example: 'Buyer Name' }),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], PortalAdminCreateUserDto.prototype, "name", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ example: '+251911000000' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], PortalAdminCreateUserDto.prototype, "phone", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ example: 'TempPass123!', description: 'Initial password' }),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], PortalAdminCreateUserDto.prototype, "password", void 0);
class PortalAdminToggleAccessDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { portalIsActive: { required: true, type: () => Boolean } };
    }
}
exports.PortalAdminToggleAccessDto = PortalAdminToggleAccessDto;
__decorate([
    (0, swagger_1.ApiProperty)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], PortalAdminToggleAccessDto.prototype, "portalIsActive", void 0);
//# sourceMappingURL=portal-admin-create-price.dto.js.map