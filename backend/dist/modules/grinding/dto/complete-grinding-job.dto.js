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
exports.CompleteGrindingJobDto = void 0;
const openapi = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const swagger_1 = require("@nestjs/swagger");
class CompleteGrindingJobDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { actualInputKg: { required: false, type: () => Number, minimum: 1 }, actualOutputKg: { required: true, type: () => Number, minimum: 1 }, warehouseId: { required: false, type: () => String }, notes: { required: false, type: () => String } };
    }
}
exports.CompleteGrindingJobDto = CompleteGrindingJobDto;
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'Actual roasted coffee input in kg (defaults to sum of allocated lots if omitted)' }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.IsPositive)(),
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", Number)
], CompleteGrindingJobDto.prototype, "actualInputKg", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Actual ground coffee output in kg (cannot exceed input)' }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.IsPositive)(),
    __metadata("design:type", Number)
], CompleteGrindingJobDto.prototype, "actualOutputKg", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'Destination warehouse ID for ground coffee (defaults to WH-GROUND)' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", String)
], CompleteGrindingJobDto.prototype, "warehouseId", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'Completion notes or quality observations' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", String)
], CompleteGrindingJobDto.prototype, "notes", void 0);
//# sourceMappingURL=complete-grinding-job.dto.js.map