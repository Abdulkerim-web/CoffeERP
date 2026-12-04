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
exports.TriggerWorkflowDto = exports.UpdateWorkflowDto = exports.CreateWorkflowDto = exports.WorkflowStepDto = exports.WorkflowConditionDto = void 0;
const openapi = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
class WorkflowConditionDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { field: { required: true, type: () => String }, operator: { required: true, enum: ["gt", "contains", "gte", "lte", "lt", "eq"], enum: ['eq', 'gt', 'lt', 'gte', 'lte', 'contains'] }, value: { required: false, type: () => Object } };
    }
}
exports.WorkflowConditionDto = WorkflowConditionDto;
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], WorkflowConditionDto.prototype, "field", void 0);
__decorate([
    (0, class_validator_1.IsIn)(['eq', 'gt', 'lt', 'gte', 'lte', 'contains']),
    __metadata("design:type", String)
], WorkflowConditionDto.prototype, "operator", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", Object)
], WorkflowConditionDto.prototype, "value", void 0);
class WorkflowStepDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { id: { required: true, type: () => String, minLength: 1 }, name: { required: true, type: () => String, minLength: 1, maxLength: 120 }, action: { required: true, type: () => String, minLength: 1 }, condition: { required: false, type: () => require("./workflow.dto").WorkflowConditionDto }, params: { required: false, type: "object", additionalProperties: true } };
    }
}
exports.WorkflowStepDto = WorkflowStepDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    __metadata("design:type", String)
], WorkflowStepDto.prototype, "id", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], WorkflowStepDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    __metadata("design:type", String)
], WorkflowStepDto.prototype, "action", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateNested)(),
    (0, class_transformer_1.Type)(() => WorkflowConditionDto),
    __metadata("design:type", WorkflowConditionDto)
], WorkflowStepDto.prototype, "condition", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", Object)
], WorkflowStepDto.prototype, "params", void 0);
class CreateWorkflowDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { id: { required: false, type: () => String, maxLength: 80 }, name: { required: true, type: () => String, minLength: 2, maxLength: 120 }, trigger: { required: true, type: () => String, minLength: 2, maxLength: 80 }, condition: { required: false, type: () => require("./workflow.dto").WorkflowConditionDto }, steps: { required: true, type: () => [require("./workflow.dto").WorkflowStepDto] }, isActive: { required: false, type: () => Boolean } };
    }
}
exports.CreateWorkflowDto = CreateWorkflowDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], CreateWorkflowDto.prototype, "id", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], CreateWorkflowDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], CreateWorkflowDto.prototype, "trigger", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateNested)(),
    (0, class_transformer_1.Type)(() => WorkflowConditionDto),
    __metadata("design:type", WorkflowConditionDto)
], CreateWorkflowDto.prototype, "condition", void 0);
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => WorkflowStepDto),
    __metadata("design:type", Array)
], CreateWorkflowDto.prototype, "steps", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], CreateWorkflowDto.prototype, "isActive", void 0);
class UpdateWorkflowDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { name: { required: false, type: () => String, minLength: 2, maxLength: 120 }, trigger: { required: false, type: () => String, minLength: 2, maxLength: 80 }, condition: { required: false, type: () => require("./workflow.dto").WorkflowConditionDto }, steps: { required: false, type: () => [require("./workflow.dto").WorkflowStepDto] }, isActive: { required: false, type: () => Boolean } };
    }
}
exports.UpdateWorkflowDto = UpdateWorkflowDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], UpdateWorkflowDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], UpdateWorkflowDto.prototype, "trigger", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateNested)(),
    (0, class_transformer_1.Type)(() => WorkflowConditionDto),
    __metadata("design:type", WorkflowConditionDto)
], UpdateWorkflowDto.prototype, "condition", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => WorkflowStepDto),
    __metadata("design:type", Array)
], UpdateWorkflowDto.prototype, "steps", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UpdateWorkflowDto.prototype, "isActive", void 0);
class TriggerWorkflowDto {
    static _OPENAPI_METADATA_FACTORY() {
        return { payload: { required: false, type: "object", additionalProperties: true } };
    }
}
exports.TriggerWorkflowDto = TriggerWorkflowDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", Object)
], TriggerWorkflowDto.prototype, "payload", void 0);
//# sourceMappingURL=workflow.dto.js.map