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
exports.CreateGrindingJobDto = exports.GrindingJobLotItemDto = void 0;
const openapi = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const swagger_1 = require("@nestjs/swagger");
const client_1 = require("@prisma/client");
class GrindingJobLotItemDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { lotId: { required: true, type: () => String }, quantityKg: { required: true, type: () => Number, minimum: 1 } };
    }
}
exports.GrindingJobLotItemDto = GrindingJobLotItemDto;
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'ID of the source roasted coffee inventory lot' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], GrindingJobLotItemDto.prototype, "lotId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Quantity (kg) allocated from this lot' }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.IsPositive)(),
    __metadata("design:type", Number)
], GrindingJobLotItemDto.prototype, "quantityKg", void 0);
class CreateGrindingJobDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { originId: { required: true, type: () => String }, roastLevel: { required: true, enum: ["MEDIUM", "LIGHT", "MEDIUM_DARK", "DARK"] }, plannedInputKg: { required: true, type: () => Number, minimum: 1 }, grindSize: { required: false, type: () => String }, machineId: { required: false, type: () => String }, assignedOperatorId: { required: false, type: () => String }, scheduledAt: { required: false, type: () => Object }, notes: { required: false, type: () => String }, lots: { required: true, type: () => [require("./create-grinding-job.dto").GrindingJobLotItemDto] } };
    }
}
exports.CreateGrindingJobDto = CreateGrindingJobDto;
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Coffee Origin ID (single origin constraint strictly enforced)' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], CreateGrindingJobDto.prototype, "originId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ enum: client_1.RoastLevel, description: 'Roast level of whole beans to grind (single roast level constraint)' }),
    (0, class_validator_1.IsEnum)(client_1.RoastLevel),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], CreateGrindingJobDto.prototype, "roastLevel", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Planned input quantity in kg' }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.IsPositive)(),
    __metadata("design:type", Number)
], CreateGrindingJobDto.prototype, "plannedInputKg", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'Target grind size / specification (e.g. ESPRESSO, DRIP_FILTER, FRENCH_PRESS, TURKISH, COLD_BREW)' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", String)
], CreateGrindingJobDto.prototype, "grindSize", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'Grinder machine ID' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", String)
], CreateGrindingJobDto.prototype, "machineId", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'Assigned operator user ID' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", String)
], CreateGrindingJobDto.prototype, "assignedOperatorId", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'Scheduled execution date/time' }),
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", Object)
], CreateGrindingJobDto.prototype, "scheduledAt", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'Production notes or grinding recipe instructions' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", String)
], CreateGrindingJobDto.prototype, "notes", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: [GrindingJobLotItemDto], description: 'List of roasted coffee lots allocated for this job' }),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => GrindingJobLotItemDto),
    __metadata("design:type", Array)
], CreateGrindingJobDto.prototype, "lots", void 0);
//# sourceMappingURL=create-grinding-job.dto.js.map