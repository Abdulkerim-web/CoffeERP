-- Phase 3: Add CHECK constraints for inventory integrity
-- Prevents negative inventory values at database level

-- Add constraint: totalWeightKg must be non-negative
ALTER TABLE inventory_lots 
ADD CONSTRAINT check_total_weight_non_negative 
CHECK ("totalWeightKg" >= 0);

-- Add constraint: availableWeightKg must be non-negative
ALTER TABLE inventory_lots 
ADD CONSTRAINT check_available_weight_non_negative 
CHECK ("availableWeightKg" >= 0);

-- Add constraint: reservedWeightKg must be non-negative
ALTER TABLE inventory_lots 
ADD CONSTRAINT check_reserved_weight_non_negative 
CHECK ("reservedWeightKg" >= 0);

-- Note: We do NOT add totalWeightKg = availableWeightKg + reservedWeightKg constraint
-- because the inventory model allows flexibility for various states and types
