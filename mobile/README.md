# Flavor Coffee ERP — Mobile Portal App (React Native + Expo)

Unified React Native (Expo + TypeScript) mobile application mirroring the **Customer**, **Supplier**, and **Delivery Driver** ERP portals (`frontend/` and `portal/` remain untouched). Connects directly to the Flavor Coffee ERP NestJS backend (`/api/v1`) and PostgreSQL/Supabase database.

## Included Portals (1:1 Parity with ERP)

### Sign In & Customer Onboarding (`src/screens/auth/`)
- **Login (`LoginScreen`)**: Username/Email + Password (`POST /api/v1/auth/login`), demo accounts (`Customer Demo`, `Supplier Demo`, `Driver Demo (Yonas)`), New Coffee Buyer (`Status` & `Register as a Customer`), and `⚙️ API Server` modal to configure the backend URL for Expo Go.
- **Customer Self-Registration (`CustomerRegisterScreen`)**: 5-section registration form, password strength bar, `SR-XXX` sales rep verification (`/sales-representatives/verify/:repCode`).
- **Registration Status (`RegistrationStatusScreen`)**: Auto-loads last submission and supports manual lookup (`/customer-registrations/status`).

### Customer Portal (`CUSTOMER`) — [CustomerNavigator.tsx](src/navigation/CustomerNavigator.tsx)
Exact ERP `NAV_CUSTOMER` navigation in the standard `☰` Toggle Menu Drawer (collapsible left sidebar on wide tablets) + topbar notifications & logout:
- **Dashboard (`CustomerDashboardScreen`)**: Responsive 2/4-column KPI cards, Recent Updates notifications, Recent Orders, quick actions.
- **Catalog (`CustomerCatalogScreen`)**: Search, `ALL`/`ROASTED`/`RAW` filters, availability refresh, stock vs freshly roasted badges, `Order →` prefill.
- **My Orders (`CustomerOrdersScreen`), Place Order (`CustomerPlaceOrderScreen`), Order Detail (`CustomerOrderDetailScreen`)**: Multi-item cart, Delivery/Pickup, 15% VAT, Urgent Priority (≤ 20 kg roasted), 8-step order stepper, POD review (signature + photo/PDF), Accept Delivery, Report Delivery Problem (with photo), Payment Receipt submission (image/PDF), and 1–5 star Feedback.
- **Invoices (`CustomerInvoicesScreen`)**: Issued invoices, paid/balance amounts, overdue highlight, linked order navigation.
- **Notifications (`NotificationsScreen`)**: Unread counts, filters, search, read/unread/delete actions, tap-to-open target.
- **My Profile (`CustomerProfileScreen`)**: Account info, Business account + Delivery Branches, and Change Password (`/portal/profile/password`).

### Supplier Portal (`SUPPLIER`) — [SupplierNavigator.tsx](src/navigation/SupplierNavigator.tsx)
Exact match to ERP `NAV_SUPPLIER` (`SupplierPortalPage.tsx` + `☰` Toggle Menu Drawer & topbar notifications):
- **Purchasing Requests & Payments (`SupplierPortalScreen`)**:
  - **Purchasing Requests**: Responsive KPI cards (`Pending Response`, `Accepted`, `Counterproposed`, `Rejected`), request list, Request Details modal, Accept / Counterpropose / Reject flows.
  - **Payments & Confirmations**: Recorded payments with Payable/GRN/PO details, Confirm Receipt / Report Discrepancy modals, and Payables & Settlement summary.
- **Notifications (`NotificationsScreen`)**: Accessible from both the `☰` Toggle Menu and topbar `🔔` bell dropdown (`View all →`).

### Delivery Driver Portal (`DELIVERY_DRIVER`) — [DriverNavigator.tsx](src/navigation/DriverNavigator.tsx)
Exact match to ERP `NAV_DRIVER` (`DriverDeliveryWorkspace.tsx` + `NotificationsPage.tsx` + `☰` Toggle Menu Drawer):
- **My Deliveries (`DriverDeliveriesScreen`)**: `Active`, `Discrepancies`, and `Completed` views (accessible from both the Toggle Menu and filter tabs), Custody Handover Verification modal (un-prefilled weight + photo), `START DELIVERY`, and Proof of Delivery modal with Touch Signature Pad (`data:image/png;base64,...`) and camera/gallery/PDF upload.
- **Notifications (`NotificationsScreen`)**: Accessible from both the `☰` Toggle Menu and topbar `🔔` bell dropdown.

## Running on Expo Go (Phone)

1. Make sure no older server is already holding ports `3000` (backend) or `8081` (Expo):
   ```bash
   ss -tlnp | grep -E ':(3000|8081)\b'
   ```
   If an old process is occupying them, stop it first (or start Expo on `--port 8082`).

2. Start the Flavor Coffee ERP backend on port `3000` (Node 22):
   ```bash
   nvm use 22
   cd "/home/abdulkerim/Downloads/Telegram Desktop/FV/backend"
   set -a && source .env && set +a
   node dist/main.js
   ```

3. Start Expo Go in `mobile/` (in a second terminal, using Node 22 and `--max-workers 2` to avoid memory exhaustion/segfaults):
   ```bash
   nvm use 22
   cd "/home/abdulkerim/Downloads/Telegram Desktop/FV/mobile"
   npm start
   ```
   (`npm start` runs `expo start --go --lan --max-workers 2`.)

4. Install **Expo Go** on Android (Google Play) or iOS (App Store), connect your phone to the same Wi-Fi network as your PC, and scan the QR code printed in the terminal.
5. On the app's **Login** screen, check `⚙️ API Server` at the bottom and tap **Test Connection** (or **Auto-Detect**) so it points to `http://<YOUR-PC-LAN-IP>:3000`. If your router/hotspot blocks LAN ports, connect via USB and run `adb reverse tcp:3000 tcp:3000` with `http://localhost:3000`.

## Tests & Build Verification

```bash
cd mobile
npm run typecheck
npm test
npx expo export --platform android
npx expo export --platform web
```
