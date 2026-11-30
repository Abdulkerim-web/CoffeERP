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
exports.PortalCreateOrderDto = exports.PortalOrderLineDto = void 0;
const openapi = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const swagger_1 = require("@nestjs/swagger");
class PortalOrderLineDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { originId: { required: true, type: () => String }, productCategory: { required: true, enum: ["ROASTED", "RAW"], enum: ['RAW', 'ROASTED'] }, roastLevel: { required: false, type: () => String, enum: ['LIGHT', 'MEDIUM', 'MEDIUM_DARK', 'DARK'] }, productForm: { required: false, type: () => String, enum: ['WHOLE_BEAN', 'GROUND'] }, packagingTier: { required: false, type: () => String, enum: ['BRANDED', 'TRANSPARENT'] }, quantityKg: { required: true, type: () => Number, minimum: 1 } };
    }
}
exports.PortalOrderLineDto = PortalOrderLineDto;
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'CoffeeOrigin ID' }),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], PortalOrderLineDto.prototype, "originId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ enum: ['RAW', 'ROASTED'] }),
    (0, class_validator_1.IsIn)(['RAW', 'ROASTED']),
    __metadata("design:type", String)
], PortalOrderLineDto.prototype, "productCategory", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ enum: ['LIGHT', 'MEDIUM', 'MEDIUM_DARK', 'DARK'] }),
    (0, class_validator_1.ValidateIf)((o) => o.productCategory === 'ROASTED'),
    (0, class_validator_1.IsIn)(['LIGHT', 'MEDIUM', 'MEDIUM_DARK', 'DARK'], {
        message: 'Roast level (LIGHT, MEDIUM, MEDIUM_DARK, DARK) is required for roasted coffee.',
    }),
    __metadata("design:type", String)
], PortalOrderLineDto.prototype, "roastLevel", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ enum: ['WHOLE_BEAN', 'GROUND'] }),
    (0, class_validator_1.ValidateIf)((o) => o.productCategory === 'ROASTED'),
    (0, class_validator_1.IsIn)(['WHOLE_BEAN', 'GROUND'], {
        message: 'Product form (WHOLE_BEAN, GROUND) is required for roasted coffee.',
    }),
    __metadata("design:type", String)
], PortalOrderLineDto.prototype, "productForm", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ enum: ['BRANDED', 'TRANSPARENT'] }),
    (0, class_validator_1.ValidateIf)((o) => o.productCategory === 'ROASTED'),
    (0, class_validator_1.IsIn)(['BRANDED', 'TRANSPARENT'], {
        message: 'Packaging type (BRANDED, TRANSPARENT) is required for roasted coffee.',
    }),
    __metadata("design:type", String)
], PortalOrderLineDto.prototype, "packagingTier", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Quantity in kg', minimum: 1 }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(1),
    __metadata("design:type", Number)
], PortalOrderLineDto.prototype, "quantityKg", void 0);
class PortalCreateOrderDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { lines: { required: true, type: () => [require("./portal-create-order.dto").PortalOrderLineDto], minItems: 1 }, fulfillmentType: { required: false, enum: ["DELIVERY", "PICKUP"], enum: ['DELIVERY', 'PICKUP'] }, deliveryAddress: { required: false, type: () => String }, customerInstructions: { required: false, type: () => String }, branchId: { required: false, type: () => String }, isUrgent: { required: false, type: () => Boolean } };
    }
}
exports.PortalCreateOrderDto = PortalCreateOrderDto;
__decorate([
    (0, swagger_1.ApiProperty)({ type: [PortalOrderLineDto] }),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMinSize)(1, { message: 'Order must contain at least one line item.' }),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => PortalOrderLineDto),
    __metadata("design:type", Array)
], PortalCreateOrderDto.prototype, "lines", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ enum: ['DELIVERY', 'PICKUP'], default: 'DELIVERY' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['DELIVERY', 'PICKUP']),
    __metadata("design:type", String)
], PortalCreateOrderDto.prototype, "fulfillmentType", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], PortalCreateOrderDto.prototype, "deliveryAddress", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)(),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], PortalCreateOrderDto.prototype, "customerInstructions", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'CustomerBranch ID for delivery' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], PortalCreateOrderDto.prototype, "branchId", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'Urgent order request (roasted coffee up to 20 kg)' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], PortalCreateOrderDto.prototype, "isUrgent", void 0);
//# sourceMappingURL=portal-create-order.dto.js.map