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
exports.CreateOrderDto = exports.OrderLineItemDto = void 0;
const openapi = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const swagger_1 = require("@nestjs/swagger");
const class_transformer_1 = require("class-transformer");
const client_1 = require("@prisma/client");
class OrderLineItemDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { productForm: { required: true, enum: ["GROUND", "WHOLE_BEAN"], enum: ['WHOLE_BEAN', 'GROUND'] }, originId: { required: true, type: () => String }, roastLevel: { required: true, enum: ["MEDIUM", "LIGHT", "MEDIUM_DARK", "DARK"] }, packageSizeId: { required: true, type: () => String }, packagingMaterialId: { required: false, type: () => String }, quantity: { required: true, type: () => Number, minimum: 1, minimum: 1 }, unitPrice: { required: true, type: () => Number, minimum: 1 }, weightKg: { required: false, type: () => Number } };
    }
}
exports.OrderLineItemDto = OrderLineItemDto;
__decorate([
    (0, swagger_1.ApiProperty)({ enum: ['WHOLE_BEAN', 'GROUND'], description: 'Product form: Whole Roasted Beans or Ground Coffee' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsIn)(['WHOLE_BEAN', 'GROUND']),
    __metadata("design:type", String)
], OrderLineItemDto.prototype, "productForm", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Authoritative Coffee Origin ID' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], OrderLineItemDto.prototype, "originId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ enum: client_1.RoastLevel, description: 'Roast level of finished coffee product' }),
    (0, class_validator_1.IsEnum)(client_1.RoastLevel),
    __metadata("design:type", String)
], OrderLineItemDto.prototype, "roastLevel", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Package Size ID (e.g. 500g, 1kg, 2kg, 5kg)' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], OrderLineItemDto.prototype, "packageSizeId", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'Packaging Material ID (Transparent plastic packaging or Standard packaging)' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], OrderLineItemDto.prototype, "packagingMaterialId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ example: 20, description: 'Quantity of finished coffee packages (bags) ordered' }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.IsPositive)(),
    (0, class_validator_1.Min)(1),
    __metadata("design:type", Number)
], OrderLineItemDto.prototype, "quantity", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ example: 850.0, description: 'Authoritative unit price per finished package (ETB)' }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.IsPositive)(),
    __metadata("design:type", Number)
], OrderLineItemDto.prototype, "unitPrice", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'Total line weight in kg (calculated automatically if omitted)' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], OrderLineItemDto.prototype, "weightKg", void 0);
class CreateOrderDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { customerId: { required: true, type: () => String }, branchId: { required: false, type: () => String }, deliveryDate: { required: false, type: () => String }, deliveryAddress: { required: false, type: () => String }, customerInstructions: { required: false, type: () => String }, paymentTerms: { required: false, type: () => String }, notes: { required: false, type: () => String }, submitForApproval: { required: false, type: () => Boolean }, isUrgent: { required: false, type: () => Boolean }, lineItems: { required: true, type: () => [require("./create-order.dto").OrderLineItemDto] } };
    }
}
exports.CreateOrderDto = CreateOrderDto;
__decorate([
    (0, swagger_1.ApiProperty)({ description: 'Customer ID' }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "customerId", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'Optional Customer Branch ID' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "branchId", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'Requested customer delivery date' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "deliveryDate", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'Delivery destination address' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "deliveryAddress", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'Special customer handling / delivery instructions' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "customerInstructions", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ example: 'NET_30', description: 'Commercial payment terms (e.g. NET_30, IMMEDIATE, CREDIT)' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "paymentTerms", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ description: 'Internal order notes' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "notes", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ default: false, description: 'Submit directly for Manager review (sets status to PENDING_APPROVAL)' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], CreateOrderDto.prototype, "submitForApproval", void 0);
__decorate([
    (0, swagger_1.ApiPropertyOptional)({ default: false, description: 'Urgent priority order (eligible roasted orders up to 20 kg)' }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], CreateOrderDto.prototype, "isUrgent", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({ type: [OrderLineItemDto], description: 'Order product line items' }),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => OrderLineItemDto),
    __metadata("design:type", Array)
], CreateOrderDto.prototype, "lineItems", void 0);
//# sourceMappingURL=create-order.dto.js.map