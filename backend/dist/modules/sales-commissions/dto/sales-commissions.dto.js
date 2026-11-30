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
exports.ReverseCommissionDto = exports.PayCommissionDto = exports.CommissionAllocationItemDto = void 0;
const openapi = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const swagger_1 = require("@nestjs/swagger");
class CommissionAllocationItemDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { salesCommissionId: { required: true, type: () => String, format: "uuid" }, amount: { required: true, type: () => Number, minimum: 1 } };
    }
}
exports.CommissionAllocationItemDto = CommissionAllocationItemDto;
__decorate([
    (0, swagger_1.ApiProperty)(),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], CommissionAllocationItemDto.prototype, "salesCommissionId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ example: 1500 }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.IsPositive)(),
    __metadata("design:type", Number)
], CommissionAllocationItemDto.prototype, "amount", void 0);
class PayCommissionDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { salesRepresentativeId: { required: true, type: () => String, format: "uuid" }, totalAmount: { required: true, type: () => Number, minimum: 1 }, paymentMethod: { required: true, type: () => String, maxLength: 50 }, reference: { required: false, type: () => String, maxLength: 120 }, notes: { required: false, type: () => String, maxLength: 500 }, allocations: { required: false, type: () => [require("./sales-commissions.dto").CommissionAllocationItemDto] } };
    }
}
exports.PayCommissionDto = PayCommissionDto;
__decorate([
    (0, swagger_1.ApiProperty)(),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], PayCommissionDto.prototype, "salesRepresentativeId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ example: 6000 }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.IsPositive)(),
    __metadata("design:type", Number)
], PayCommissionDto.prototype, "totalAmount", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ example: 'BANK_TRANSFER' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.MaxLength)(50),
    __metadata("design:type", String)
], PayCommissionDto.prototype, "paymentMethod", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ example: 'FT-2026-00981' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], PayCommissionDto.prototype, "reference", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ example: 'Monthly commission settlement' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], PayCommissionDto.prototype, "notes", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ type: [CommissionAllocationItemDto] }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => CommissionAllocationItemDto),
    __metadata("design:type", Array)
], PayCommissionDto.prototype, "allocations", void 0);
class ReverseCommissionDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { reason: { required: true, type: () => String, maxLength: 500 } };
    }
}
exports.ReverseCommissionDto = ReverseCommissionDto;
__decorate([
    (0, swagger_1.ApiProperty)({ example: 'Customer payment reversed / voided' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], ReverseCommissionDto.prototype, "reason", void 0);
//# sourceMappingURL=sales-commissions.dto.js.map