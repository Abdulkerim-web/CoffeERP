"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const core_1 = require("@nestjs/core");
const client_1 = require("@prisma/client");
const quality_controller_1 = require("./quality.controller");
const receiving_controller_1 = require("../receiving/receiving.controller");
const inventory_controller_1 = require("../inventory/inventory.controller");
describe('Role Separation & Security Enforcement', () => {
    const reflector = new core_1.Reflector();
    describe('QualityController - QC Decisions Restricted to QUALITY_INSPECTOR', () => {
        it('createInspection must require QUALITY_INSPECTOR only', () => {
            const roles = reflector.get('roles', quality_controller_1.QualityController.prototype.createInspection);
            expect(roles).toEqual([client_1.UserRole.QUALITY_INSPECTOR]);
            expect(roles).not.toContain(client_1.UserRole.GENERAL_MANAGER);
        });
        it('passInspection must require QUALITY_INSPECTOR only', () => {
            const roles = reflector.get('roles', quality_controller_1.QualityController.prototype.passInspection);
            expect(roles).toEqual([client_1.UserRole.QUALITY_INSPECTOR]);
            expect(roles).not.toContain(client_1.UserRole.GENERAL_MANAGER);
        });
        it('rejectInspection must require QUALITY_INSPECTOR only', () => {
            const roles = reflector.get('roles', quality_controller_1.QualityController.prototype.rejectInspection);
            expect(roles).toEqual([client_1.UserRole.QUALITY_INSPECTOR]);
            expect(roles).not.toContain(client_1.UserRole.GENERAL_MANAGER);
        });
        it('partialAcceptInspection must require QUALITY_INSPECTOR only', () => {
            const roles = reflector.get('roles', quality_controller_1.QualityController.prototype.partialAcceptInspection);
            expect(roles).toEqual([client_1.UserRole.QUALITY_INSPECTOR]);
            expect(roles).not.toContain(client_1.UserRole.GENERAL_MANAGER);
        });
    });
    describe('ReceivingController - Physical Acceptance Restricted to STORE_KEEPER', () => {
        it('confirm must require STORE_KEEPER only', () => {
            const roles = reflector.get('roles', receiving_controller_1.ReceivingController.prototype.confirm);
            expect(roles).toEqual([client_1.UserRole.STORE_KEEPER]);
            expect(roles).not.toContain(client_1.UserRole.GENERAL_MANAGER);
        });
        it('reject must require STORE_KEEPER only', () => {
            const roles = reflector.get('roles', receiving_controller_1.ReceivingController.prototype.reject);
            expect(roles).toEqual([client_1.UserRole.STORE_KEEPER]);
            expect(roles).not.toContain(client_1.UserRole.GENERAL_MANAGER);
        });
    });
    describe('InventoryController - Direct Stock Alterations Restricted', () => {
        it('create (lot creation) must restrict General Manager from bypassing workflow', () => {
            const roles = reflector.get('roles', inventory_controller_1.InventoryController.prototype.create);
            expect(roles).toEqual([client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER]);
            expect(roles).not.toContain(client_1.UserRole.GENERAL_MANAGER);
        });
        it('adjust must restrict General Manager from direct balance manipulation', () => {
            const roles = reflector.get('roles', inventory_controller_1.InventoryController.prototype.adjust);
            expect(roles).toEqual([client_1.UserRole.STORE_KEEPER, client_1.UserRole.INVENTORY_MANAGER]);
            expect(roles).not.toContain(client_1.UserRole.GENERAL_MANAGER);
        });
    });
});
//# sourceMappingURL=role-separation.spec.js.map