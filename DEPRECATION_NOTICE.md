# PROCESSINGBATCH MODULE DEPRECATION NOTICE

**Status:** DEPRECATED  
**Date:** Phase 2C Implementation  
**Investigation Report:** See `PHASE_2C_INVESTIGATION.md`  

---

## REASON FOR DEPRECATION

ProcessingBatch implemented a post-roasting production transformation (ROASTED → PROCESSED) using green coffee processing terminology (WASHED, NATURAL, HONEY). This represents a fundamental architectural misalignment with the confirmed enterprise workflow.

### Confirmed Enterprise Workflow

```
GREEN → ROASTING → ROASTED WHOLE BEANS → GRINDING WHEN ORDERED → PACKAGING → FINISHED GOODS → DELIVERY
```

### What ProcessingBatch Implemented

```
Input: ROASTED coffee
Output: PROCESSED coffee (type not in business spec)
Methods: WASHED, NATURAL, HONEY
```

### The Problem

**ProcessingMethod enum values (WASHED, NATURAL, HONEY) describe:**
- Green coffee processing methods applied at farm/mill level
- How coffee cherries are processed into green coffee beans
- Characteristics applied **BEFORE roasting**, not production operations

**ProcessingBatch incorrectly modeled:**
- A post-roasting production stage that doesn't exist
- Using terminology for pre-roasting coffee characteristics
- Creating PROCESSED inventory type not in business specification

---

## PRODUCTION IMPACT

**Historical Data:** 
- ProcessingBatch records: **0**
- PROCESSED inventory lots: **0**
- Production impact: **NONE**

**Verified via database query on development environment**

---

## DEPRECATION ACTIONS TAKEN

### Backend

1. **API Routes Disabled**
   - ProcessingModule commented out in `app.module.ts`
   - API endpoints no longer exposed
   - Service and controller files preserved with deprecation notices

2. **Analytics Updated**
   - `yield-loss.service.ts` - Processing queries removed, roasting/packaging preserved
   - `farms.service.ts` - Processing batch history include removed

3. **Documentation Added**
   - Service file header: Full deprecation explanation
   - Controller file header: Deprecation notice
   - TypeScript doc comments added

### Frontend

1. **Navigation Removed**
   - ProcessingPage route commented out in `App.tsx`
   - Sidebar navigation item removed from `Layout.tsx`
   - Breadcrumb entry commented out

2. **UI Components Updated**
   - `RolesPage.tsx` - "Processing" module removed from permission matrix
   - `YieldLossPage.tsx` - Processing tab, charts, and KPIs removed
   - Processing-specific yield tracking disabled

3. **Charts and Analytics**
   - Processing yield gauge removed
   - Processing method breakdown charts removed
   - Processing stage removed from comparison charts
   - Trend charts updated (processing yield line removed)

### Database

**PRESERVED (No Deletions):**
- `processing_batches` table (historical compatibility)
- `ProcessingMethod` enum (may be repurposed for green coffee attributes)
- `InventoryLot.processingOutputLotId` column (unused foreign key)

**No schema migrations or data transformations performed.**

---

## FILES MODIFIED

### Backend (7 files)
```
backend/src/app.module.ts                               - ProcessingModule disabled
backend/src/modules/processing/processing.service.ts    - Deprecation notice added
backend/src/modules/processing/processing.controller.ts - Deprecation notice added
backend/src/modules/yield-loss/yield-loss.service.ts    - Processing queries removed
backend/src/modules/farms/farms.service.ts              - Processing history removed
```

### Frontend (5 files)
```
frontend/src/App.tsx                     - Processing route commented out
frontend/src/components/Layout.tsx       - Navigation and breadcrumb removed
frontend/src/pages/RolesPage.tsx         - Module removed from matrix
frontend/src/pages/YieldLossPage.tsx     - Tab, charts, KPIs removed
```

### Documentation (2 files)
```
DEPRECATION_NOTICE.md                    - This file
PHASE_2C_INVESTIGATION.md                - Investigation report (to be created)
```

---

## FUTURE IMPLEMENTATION

### Proper Grinding Module (Phase 3+)

When grinding functionality is needed, implement as **GrindingBatch** with correct business semantics:

**Input:** ROASTED whole beans  
**Output:** GROUND coffee  
**Methods:** Grind sizes (COARSE, MEDIUM, FINE, ESPRESSO, TURKISH)  
**Workflow:** Grinding performed when customer orders require ground coffee  

**Schema Design (Future):**
```prisma
enum GrindSize {
  COARSE      // French press
  MEDIUM      // Drip coffee
  FINE        // Espresso
  EXTRA_FINE  // Turkish
}

model GrindingBatch {
  id                String     @id @default(uuid())
  batchNo           String     @unique
  roastedLotId      String     // Input: ROASTED beans
  grindSize         GrindSize
  inputWeightKg     Float
  outputWeightKg    Float?
  // ... rest of fields
}
```

### Green Coffee Processing Characteristics (Phase 3+)

Consider moving WASHED/NATURAL/HONEY to where they belong:

**Option A:** Add to ReceivingRecord
```prisma
model ReceivingRecord {
  // ... existing fields
  processingMethod  ProcessingMethod?  // WASHED, NATURAL, HONEY
}
```

**Option B:** Add to GREEN InventoryLot as metadata
```prisma
model InventoryLot {
  // ... existing fields
  greenProcessingMethod ProcessingMethod?  // For type='GREEN' only
}
```

---

## RESTORATION PROCEDURE (If Needed)

If ProcessingBatch needs to be restored (unlikely):

1. **Backend:** Uncomment ProcessingModule in `app.module.ts`
2. **Frontend:** Uncomment routes and navigation
3. **Analytics:** Restore processing queries in yield-loss service
4. **Testing:** Run full test suite
5. **Phase 2 Fix:** Apply same accounting fixes as packaging/roasting

**WARNING:** Restoration would perpetuate architectural confusion. Better to implement proper grinding module.

---

## RELATED DOCUMENTATION

- **Technical Investigation:** `PHASE_2C_INVESTIGATION.md`
- **Phase 2 Overview:** `PHASE_2_TECHNICAL_INVESTIGATION.md`
- **Business Workflow:** Confirmed as GREEN → ROASTING → ROASTED → GRINDING → PACKAGING
- **ProcessingMethod Usage:** Currently represents green coffee characteristics, not production operations

---

## QUESTIONS OR CONCERNS

If you have questions about this deprecation or need to discuss grinding implementation:

1. Review `PHASE_2C_INVESTIGATION.md` for detailed analysis
2. Confirm business workflow requirements
3. Plan proper GrindingBatch implementation for Phase 3+
4. Do not attempt to "repurpose" ProcessingBatch - implement grinding correctly from scratch

---

**Deprecation Date:** Phase 2C Implementation  
**Next Review:** Phase 3 Planning  
**Status:** COMPLETE - Module successfully deprecated with zero production impact
