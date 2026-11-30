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
exports.CreatePackagingJobDto = exports.PackingJobLotItemDto = void 0;
const openapi = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const swagger_1 = require("@nestjs/swagger");
const client_1 = require("@prisma/client");
class PackingJobLotItemDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { lotId: { required: true, type: () => String }, quantityKg: { required: true, type: () => Number, minimum: 1 } };
    }
}
exports.PackingJobLotItemDto = PackingJobLotItemDto;
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'ID of the source bulk coffee inventory lot (ROASTED or GROUND)' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], PackingJobLotItemDto.prototype, "lotId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Quantity (kg) allocated from this bulk lot' }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.IsPositive)(),
    __metadata("design:type", Number)
], PackingJobLotItemDto.prototype, "quantityKg", void 0);
class CreatePackagingJobDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { productForm: { required: true, enum: ["GROUND", "WHOLE_BEAN"], enum: ['WHOLE_BEAN', 'GROUND'] }, originId: { required: true, type: () => String }, roastLevel: { required: true, enum: ["MEDIUM", "LIGHT", "MEDIUM_DARK", "DARK"] }, packageSizeId: { required: true, type: () => String }, materialId: { required: true, type: () => String }, plannedQuantity: { required: true, type: () => Number, minimum: 1 }, plannedCoffeeWeightKg: { required: false, type: () => Number, minimum: 1 }, notes: { required: false, type: () => String }, lots: { required: true, type: () => [require("./create-packaging-job.dto").PackingJobLotItemDto] } };
    }
}
exports.CreatePackagingJobDto = CreatePackagingJobDto;
__decorate([
    (0, swagger_1.ApiProperty)({ enum: ['WHOLE_BEAN', 'GROUND'], description: 'Product form to package: WHOLE_BEAN or GROUND' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsIn)(['WHOLE_BEAN', 'GROUND']),
    __metadata("design:type", String)
], CreatePackagingJobDto.prototype, "productForm", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Coffee Origin ID (single origin constraint strictly enforced)' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], CreatePackagingJobDto.prototype, "originId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ enum: client_1.RoastLevel, description: 'Roast level of coffee to package (single roast level constraint)' }),
    (0, class_validator_1.IsEnum)(client_1.RoastLevel),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], CreatePackagingJobDto.prototype, "roastLevel", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Package Size ID (e.g. 500g, 1kg, 2kg, 5kg)' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], CreatePackagingJobDto.prototype, "packageSizeId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Packaging Material ID (Transparent plastic packaging or Standard packaging)' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], CreatePackagingJobDto.prototype, "materialId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Planned number of finished packages (bags) to produce' }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.IsPositive)(),
    __metadata("design:type", Number)
], CreatePackagingJobDto.prototype, "plannedQuantity", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'Planned total bulk coffee weight (kg)' }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.IsPositive)(),
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", Number)
], CreatePackagingJobDto.prototype, "plannedCoffeeWeightKg", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'Packaging notes or special customer branding instructions' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", String)
], CreatePackagingJobDto.prototype, "notes", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: [PackingJobLotItemDto], description: 'List of source bulk coffee lots allocated for this packaging job' }),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => PackingJobLotItemDto),
    __metadata("design:type", Array)
], CreatePackagingJobDto.prototype, "lots", void 0);
//# sourceMappingURL=create-packaging-job.dto.js.map