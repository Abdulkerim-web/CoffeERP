# CoffeERP

Enterprise Coffee Roasting ERP Platform with Web ERP & Portals (`frontend/`, `portal/`), NestJS + Prisma Backend (`backend/`), and unified React Native Expo Mobile Portal (`mobile/`).

## Modules
- **`backend/`** — NestJS REST API (`/api/v1`), Prisma ORM (PostgreSQL / Supabase), Cron automations, and AI Assistant (`Groq/Grok` primary -> `Google Gemini` fallback -> live ERP summary).
- **`frontend/`** — React + Vite Web ERP and Customer, Supplier, Delivery Driver, and Sales Rep portals (Vercel ready via `frontend/vercel.json`).
- **`portal/`** — Standalone web Customer Portal app.
- **`mobile/`** — Unified React Native (Expo SDK 58) Android/iOS/Expo Go app for Customer, Supplier, and Delivery Driver portals (`eas.json` APK ready).

