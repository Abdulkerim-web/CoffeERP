# Purchase Request Form Testing Guide

## Verification Checklist

### 1. Dynamic Supplier Data ✓
- [ ] Open purchase request form
- [ ] Confirm all existing suppliers appear in the list
- [ ] Verify supplier information displays correctly (name, contact, email, phone, TIN)
- [ ] Test supplier search functionality
- [ ] Close form and create a new supplier in the system
- [ ] Reopen form and verify the new supplier appears automatically
- [ ] Verify no hardcoded supplier names exist

### 2. Dynamic Coffee Origin Data ✓
- [ ] Open purchase request form, go to Step 2
- [ ] Confirm all registered coffee origins appear
- [ ] Verify these origins match the database (Bench Maji, Guji, Yirgacheffe, Harar, Jimma)
- [ ] Test origin search functionality
- [ ] Verify no hardcoded origin lists in frontend

### 3. Form UI/UX Quality ✓
- [ ] Professional, modern appearance
- [ ] Clear visual hierarchy
- [ ] Logical step-by-step flow (Supplier → Coffee → Terms → Review)
- [ ] Progress indicator shows current step
- [ ] All fields properly labeled
- [ ] Form validation works correctly
- [ ] Loading states display appropriately
- [ ] Error messages are clear and helpful

### 4. Form Functionality ✓
- [ ] Step 1: Can select supplier with search
- [ ] Step 2: Can select origin and enter quantity
- [ ] Step 3: Can enter pricing, payment terms, delivery location
- [ ] Step 4: Review summary shows all entered data correctly
- [ ] Can navigate back through steps
- [ ] Can submit complete request
- [ ] Request appears in procurement list after submission

### 5. Workflow Integration ✓
- [ ] Submitted request has correct data
- [ ] Request enters existing workflow (status: PENDING, supplierStatus: PENDING)
- [ ] Supplier receives request notification
- [ ] Authorization validation still works (cannot approve before supplier accepts)
- [ ] No existing functionality broken

### 6. Responsive Design ✓
- [ ] Form works on desktop (1920x1080)
- [ ] Form works on laptop (1366x768)
- [ ] Form works on tablet (768px width)
- [ ] Form readable and usable on smaller screens
- [ ] No horizontal scrolling issues
- [ ] Touch-friendly on mobile

### 7. Edge Cases ✓
- [ ] Empty suppliers list shows appropriate message
- [ ] Empty origins list shows appropriate message
- [ ] Search with no results shows appropriate message
- [ ] Loading states work correctly
- [ ] Network errors handled gracefully
- [ ] Form resets after successful submission

## Test Scenarios

### Scenario 1: Create Request with Existing Data
1. Log in as manager
2. Navigate to Procurement page
3. Click "+ New Request"
4. Verify form opens with modern UI
5. Verify Step 1 shows all suppliers dynamically
6. Search for supplier and select
7. Click Continue to Step 2
8. Verify all origins displayed dynamically
9. Select origin, enter quantity (e.g., 1000 kg)
10. Enter quality requirements
11. Click Continue to Step 3
12. Enter price (e.g., 150 ETB/kg)
13. Verify total calculated correctly
14. Enter payment terms and delivery location
15. Click Continue to Step 4
16. Review all data in summary
17. Click Submit Request
18. Verify request appears in procurement list

### Scenario 2: Verify New Supplier Appears Automatically
1. Note existing suppliers in form
2. Close form
3. Go to Suppliers page and create new supplier
4. Return to Procurement page
5. Open "+ New Request" form
6. Verify new supplier appears in list automatically
7. No reload or refresh required

### Scenario 3: Search Functionality
1. Open purchase request form
2. Type supplier name in search box
3. Verify filtered results show only matching suppliers
4. Clear search and verify all suppliers return
5. Go to Step 2
6. Search for origin name
7. Verify filtered results work correctly

### Scenario 4: Form Validation
1. Open form, try to continue without selecting supplier
2. Verify error message appears
3. Select supplier and continue
4. Try to continue without selecting origin
5. Verify validation error
6. Enter invalid quantity (e.g., 0 or negative)
7. Verify validation prevents continuation

### Scenario 5: Responsive Behavior
1. Open form on desktop
2. Resize browser window to tablet size
3. Verify form adjusts layout appropriately
4. All buttons and fields remain usable
5. No overlapping or cut-off content

## Expected Results

### Visual Quality
- Modern, premium enterprise appearance
- Smooth animations and transitions
- Professional color scheme and typography
- Clear visual feedback for interactions
- No UI glitches or layout issues

### Data Integration
- All suppliers from database appear dynamically
- All origins from database appear dynamically
- New suppliers appear immediately after creation
- Search filters data client-side efficiently
- No hardcoded data in frontend code

### Workflow
- Submitted requests enter purchasing workflow correctly
- All fields saved to database accurately
- Supplier receives notification
- Authorization validation intact
- No breaking changes to existing functionality

## Success Criteria

✅ Form displays with premium, modern UI  
✅ All suppliers retrieved dynamically from API  
✅ All origins retrieved dynamically from API  
✅ Search functionality works correctly  
✅ New suppliers appear automatically  
✅ Form validation prevents invalid submissions  
✅ Multi-step flow is intuitive and easy to use  
✅ Review step shows accurate summary  
✅ Submission integrates with existing workflow  
✅ Responsive design works on different screen sizes  
✅ No hardcoded supplier or origin data  
✅ Loading and error states handled gracefully  
✅ Frontend builds without errors  
✅ No console errors during usage  

## Known Issues / Notes

- Port 5173 was in use, frontend running on port 5174
- Form uses modern gradient backgrounds and animations
- Search is client-side (efficient for typical supplier counts)
- Form automatically reloads supplier/origin data when opened
- HMR (Hot Module Replacement) works correctly for development

## Browser Compatibility

Tested on:
- [ ] Chrome (latest)
- [ ] Firefox (latest)
- [ ] Edge (latest)
- [ ] Safari (if available)

## Accessibility

- [ ] Keyboard navigation works
- [ ] Screen reader friendly labels
- [ ] Focus indicators visible
- [ ] Color contrast meets WCAG standards
