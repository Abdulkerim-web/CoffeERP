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
exports.CompletePackagingJobDto = void 0;
const openapi = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const swagger_1 = require("@nestjs/swagger");
class CompletePackagingJobDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { actualQuantity: { required: true, type: () => Number, minimum: 1 }, damagedPackages: { required: false, type: () => Number, minimum: 0 }, actualCoffeeConsumedKg: { required: false, type: () => Number, minimum: 1 }, warehouseId: { required: false, type: () => String }, notes: { required: false, type: () => String } };
    }
}
exports.CompletePackagingJobDto = CompletePackagingJobDto;
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Actual number of successfully completed packages (bags)' }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.IsPositive)(),
    __metadata("design:type", Number)
], CompletePackagingJobDto.prototype, "actualQuantity", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'Number of damaged, torn, or defective packages during the run' }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", Number)
], CompletePackagingJobDto.prototype, "damagedPackages", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'Actual bulk coffee weight consumed (kg) (defaults to planned weight if omitted)' }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.IsPositive)(),
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", Number)
], CompletePackagingJobDto.prototype, "actualCoffeeConsumedKg", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'Destination warehouse ID for finished goods (defaults to WH-FINISHED)' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", String)
], CompletePackagingJobDto.prototype, "warehouseId", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'Operational completion notes or packaging observations' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", String)
], CompletePackagingJobDto.prototype, "notes", void 0);
//# sourceMappingURL=complete-packaging-job.dto.js.map