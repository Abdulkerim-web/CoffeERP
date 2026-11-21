import { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { QualityController } from './quality.controller';
import { ReceivingController } from '../receiving/receiving.controller';
import { InventoryController } from '../inventory/inventory.controller';

describe('Role Separation & Security Enforcement', () => {
  const reflector = new Reflector();

  describe('QualityController - QC Decisions Restricted to QUALITY_INSPECTOR', () => {
    it('createInspection must require QUALITY_INSPECTOR only', () => {
      const roles = reflector.get<string[]>('roles', QualityController.prototype.createInspection);
      expect(roles).toEqual([UserRole.QUALITY_INSPECTOR]);
      expect(roles).not.toContain(UserRole.GENERAL_MANAGER);
    });

    it('passInspection must require QUALITY_INSPECTOR only', () => {
      const roles = reflector.get<string[]>('roles', QualityController.prototype.passInspection);
      expect(roles).toEqual([UserRole.QUALITY_INSPECTOR]);
      expect(roles).not.toContain(UserRole.GENERAL_MANAGER);
    });

    it('rejectInspection must require QUALITY_INSPECTOR only', () => {
      const roles = reflector.get<string[]>('roles', QualityController.prototype.rejectInspection);
      expect(roles).toEqual([UserRole.QUALITY_INSPECTOR]);
      expect(roles).not.toContain(UserRole.GENERAL_MANAGER);
    });

    it('partialAcceptInspection must require QUALITY_INSPECTOR only', () => {
      const roles = reflector.get<string[]>('roles', QualityController.prototype.partialAcceptInspection);
      expect(roles).toEqual([UserRole.QUALITY_INSPECTOR]);
      expect(roles).not.toContain(UserRole.GENERAL_MANAGER);
    });
  });

  describe('ReceivingController - Physical Acceptance Restricted to STORE_KEEPER', () => {
    it('confirm must require STORE_KEEPER only', () => {
      const roles = reflector.get<string[]>('roles', ReceivingController.prototype.confirm);
      expect(roles).toEqual([UserRole.STORE_KEEPER]);
      expect(roles).not.toContain(UserRole.GENERAL_MANAGER);
    });

    it('reject must require STORE_KEEPER only', () => {
      const roles = reflector.get<string[]>('roles', ReceivingController.prototype.reject);
      expect(roles).toEqual([UserRole.STORE_KEEPER]);
      expect(roles).not.toContain(UserRole.GENERAL_MANAGER);
    });
  });

  describe('InventoryController - Direct Stock Alterations Restricted', () => {
    it('create (lot creation) must restrict General Manager from bypassing workflow', () => {
      const roles = reflector.get<string[]>('roles', InventoryController.prototype.create);
      expect(roles).toEqual([UserRole.STORE_KEEPER, UserRole.INVENTORY_MANAGER]);
      expect(roles).not.toContain(UserRole.GENERAL_MANAGER);
    });

    it('adjust must restrict General Manager from direct balance manipulation', () => {
      const roles = reflector.get<string[]>('roles', InventoryController.prototype.adjust);
      expect(roles).toEqual([UserRole.STORE_KEEPER, UserRole.INVENTORY_MANAGER]);
      expect(roles).not.toContain(UserRole.GENERAL_MANAGER);
    });
  });
});
