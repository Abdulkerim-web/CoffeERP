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
exports.ResubmitHandoverDto = exports.ReturnHandoverForCorrectionDto = exports.DispatchReserveReplenishmentDto = exports.ReportGreenShortageDto = exports.ResolveGreenDiscrepancyDto = exports.VerifyGreenHandoverDto = exports.DispatchGreenHandoverDto = exports.GreenHandoverLotAllocationDto = void 0;
const openapi = require("@nestjs/swagger");
const swagger_1 = require("@nestjs/swagger");
const client_1 = require("@prisma/client");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
class GreenHandoverLotAllocationDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { lotId: { required: true, type: () => String }, quantityKg: { required: true, type: () => Number, minimum: 0.01 } };
    }
}
exports.GreenHandoverLotAllocationDto = GreenHandoverLotAllocationDto;
__decorate([
    (0, swagger_1.ApiProperty)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], GreenHandoverLotAllocationDto.prototype, "lotId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ minimum: 0.01 }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0.01),
    __metadata("design:type", Number)
], GreenHandoverLotAllocationDto.prototype, "quantityKg", void 0);
class DispatchGreenHandoverDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { orderId: { required: true, type: () => String }, orderLineItemId: { required: true, type: () => String }, roasterId: { required: false, type: () => String }, dispatchedWeightKg: { required: true, type: () => Number, minimum: 0.01 }, lots: { required: true, type: () => [require("./green-handover.dto").GreenHandoverLotAllocationDto], minItems: 1 }, notes: { required: false, type: () => String } };
    }
}
exports.DispatchGreenHandoverDto = DispatchGreenHandoverDto;
__decorate([
    (0, swagger_1.ApiProperty)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], DispatchGreenHandoverDto.prototype, "orderId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], DispatchGreenHandoverDto.prototype, "orderLineItemId", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], DispatchGreenHandoverDto.prototype, "roasterId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ minimum: 0.01 }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0.01),
    __metadata("design:type", Number)
], DispatchGreenHandoverDto.prototype, "dispatchedWeightKg", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: [GreenHandoverLotAllocationDto] }),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMinSize)(1),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => GreenHandoverLotAllocationDto),
    __metadata("design:type", Array)
], DispatchGreenHandoverDto.prototype, "lots", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], DispatchGreenHandoverDto.prototype, "notes", void 0);
class VerifyGreenHandoverDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { receivedWeightKg: { required: true, type: () => Number, minimum: 0.01 }, notes: { required: false, type: () => String } };
    }
}
exports.VerifyGreenHandoverDto = VerifyGreenHandoverDto;
__decorate([
    (0, swagger_1.ApiProperty)({ minimum: 0.01 }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0.01),
    __metadata("design:type", Number)
], VerifyGreenHandoverDto.prototype, "receivedWeightKg", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], VerifyGreenHandoverDto.prototype, "notes", void 0);
class ResolveGreenDiscrepancyDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { outcome: { required: true, enum: ["RECOUNT_CONFIRMED", "ACCEPT_ROASTER_WEIGHT", "RETURN_TO_STOREKEEPER"], enum: ['ACCEPT_ROASTER_WEIGHT', 'RECOUNT_CONFIRMED', 'RETURN_TO_STOREKEEPER'] }, authorizedWeightKg: { required: false, type: () => Number, minimum: 0.01 }, reason: { required: true, type: () => String, minLength: 5 }, notes: { required: false, type: () => String } };
    }
}
exports.ResolveGreenDiscrepancyDto = ResolveGreenDiscrepancyDto;
__decorate([
    (0, swagger_1.ApiProperty)({ enum: ['ACCEPT_ROASTER_WEIGHT', 'RECOUNT_CONFIRMED', 'RETURN_TO_STOREKEEPER'] }),
    (0, class_validator_1.IsIn)(['ACCEPT_ROASTER_WEIGHT', 'RECOUNT_CONFIRMED', 'RETURN_TO_STOREKEEPER']),
    __metadata("design:type", String)
], ResolveGreenDiscrepancyDto.prototype, "outcome", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ minimum: 0.01 }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0.01),
    __metadata("design:type", Number)
], ResolveGreenDiscrepancyDto.prototype, "authorizedWeightKg", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ minLength: 5 }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(5),
    __metadata("design:type", String)
], ResolveGreenDiscrepancyDto.prototype, "reason", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], ResolveGreenDiscrepancyDto.prototype, "notes", void 0);
class ReportGreenShortageDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { orderId: { required: true, type: () => String }, orderLineItemId: { required: true, type: () => String }, notes: { required: false, type: () => String } };
    }
}
exports.ReportGreenShortageDto = ReportGreenShortageDto;
__decorate([
    (0, swagger_1.ApiProperty)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], ReportGreenShortageDto.prototype, "orderId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], ReportGreenShortageDto.prototype, "orderLineItemId", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], ReportGreenShortageDto.prototype, "notes", void 0);
class DispatchReserveReplenishmentDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { originId: { required: true, type: () => String }, roastLevel: { required: true, enum: ["MEDIUM", "LIGHT", "MEDIUM_DARK", "DARK"] }, roasterId: { required: false, type: () => String }, dispatchedWeightKg: { required: true, type: () => Number, minimum: 0.01 }, lots: { required: true, type: () => [require("./green-handover.dto").GreenHandoverLotAllocationDto], minItems: 1 }, notes: { required: false, type: () => String } };
    }
}
exports.DispatchReserveReplenishmentDto = DispatchReserveReplenishmentDto;
__decorate([
    (0, swagger_1.ApiProperty)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], DispatchReserveReplenishmentDto.prototype, "originId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ enum: client_1.RoastLevel }),
    (0, class_validator_1.IsEnum)(client_1.RoastLevel),
    __metadata("design:type", String)
], DispatchReserveReplenishmentDto.prototype, "roastLevel", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], DispatchReserveReplenishmentDto.prototype, "roasterId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ minimum: 0.01 }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0.01),
    __metadata("design:type", Number)
], DispatchReserveReplenishmentDto.prototype, "dispatchedWeightKg", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: [GreenHandoverLotAllocationDto] }),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMinSize)(1),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => GreenHandoverLotAllocationDto),
    __metadata("design:type", Array)
], DispatchReserveReplenishmentDto.prototype, "lots", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], DispatchReserveReplenishmentDto.prototype, "notes", void 0);
class ReturnHandoverForCorrectionDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { reason: { required: true, type: () => String, minLength: 5 }, notes: { required: false, type: () => String } };
    }
}
exports.ReturnHandoverForCorrectionDto = ReturnHandoverForCorrectionDto;
__decorate([
    (0, swagger_1.ApiProperty)({ minLength: 5 }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(5),
    __metadata("design:type", String)
], ReturnHandoverForCorrectionDto.prototype, "reason", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], ReturnHandoverForCorrectionDto.prototype, "notes", void 0);
class ResubmitHandoverDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { roasterId: { required: false, type: () => String }, dispatchedWeightKg: { required: true, type: () => Number, minimum: 0.01 }, lots: { required: true, type: () => [require("./green-handover.dto").GreenHandoverLotAllocationDto], minItems: 1 }, notes: { required: false, type: () => String } };
    }
}
exports.ResubmitHandoverDto = ResubmitHandoverDto;
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], ResubmitHandoverDto.prototype, "roasterId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ minimum: 0.01 }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0.01),
    __metadata("design:type", Number)
], ResubmitHandoverDto.prototype, "dispatchedWeightKg", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: [GreenHandoverLotAllocationDto] }),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMinSize)(1),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => GreenHandoverLotAllocationDto),
    __metadata("design:type", Array)
], ResubmitHandoverDto.prototype, "lots", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], ResubmitHandoverDto.prototype, "notes", void 0);
//# sourceMappingURL=green-handover.dto.js.map