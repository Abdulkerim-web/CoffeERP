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
exports.ExportReportDto = exports.DashboardQueryDto = exports.ReportingFilterDto = void 0;
const openapi = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
class ReportingFilterDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { fromDate: { required: false, type: () => String }, toDate: { required: false, type: () => String }, customerId: { required: false, type: () => String } };
    }
}
exports.ReportingFilterDto = ReportingFilterDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], ReportingFilterDto.prototype, "fromDate", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], ReportingFilterDto.prototype, "toDate", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], ReportingFilterDto.prototype, "customerId", void 0);
class DashboardQueryDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { dashboardId: { required: false, type: () => String }, fromDate: { required: false, type: () => String }, toDate: { required: false, type: () => String } };
    }
}
exports.DashboardQueryDto = DashboardQueryDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], DashboardQueryDto.prototype, "dashboardId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], DashboardQueryDto.prototype, "fromDate", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], DashboardQueryDto.prototype, "toDate", void 0);
class ExportReportDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { reportType: { required: true, enum: ["quality", "inventory", "roasting", "sales", "financial"], enum: ['sales', 'inventory', 'quality', 'financial', 'roasting'] }, data: { required: false, type: "object", additionalProperties: true }, fromDate: { required: false, type: () => String }, toDate: { required: false, type: () => String } };
    }
}
exports.ExportReportDto = ExportReportDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsIn)(['sales', 'inventory', 'quality', 'financial', 'roasting']),
    __metadata("design:type", String)
], ExportReportDto.prototype, "reportType", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsObject)(),
    __metadata("design:type", Object)
], ExportReportDto.prototype, "data", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], ExportReportDto.prototype, "fromDate", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], ExportReportDto.prototype, "toDate", void 0);
//# sourceMappingURL=reporting.dto.js.map