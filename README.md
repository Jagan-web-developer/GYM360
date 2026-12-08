# GYM 360 — One Platform. Complete Gym Management.

GYM 360 is a complete, multi-tenant, AI-powered Gym Management SaaS platform built with **HTML5, CSS3, Vanilla JavaScript (ES6+), GSAP, Chart.js, Lucide Icons, PWA, and Supabase (PostgreSQL, Auth, Realtime, Storage, Edge Functions)** — with zero Next.js, React, Angular, or Vue dependencies.

## Key Capabilities
- **Preserved & Upgraded Customer Website** (`index.html`): Animated hero, GSAP ScrollTrigger reveals, 16-exercise HTML5 Canvas AI Motion Studio (`assets/js/motion-studio.js`), BMI screening gauge, Mon–Sun split booking, dynamic membership plans, dynamic trainers, dynamic shop & club services (Steam, Sauna, Swimming Pool, Yoga, Zumba, CrossFit, PT, Locker Rental, custom add-ons), cart & checkout, testimonials, FAQ, WhatsApp FAB, AI chatbot, Dark/Light mode, and English/Tamil (`தமிழ்`) language support.
- **9 Role-Isolated Dashboards**:
  1. `super-admin/` — Multi-tenant gym onboarding, approvals, SaaS plans, limits, AI token quotas, audit logs, backups
  2. `gym-admin/` — 15 KPIs, branch/date filters, Chart.js analytics, all operational modules
  3. `branch-manager/` — Branch-scoped operations, attendance, CRM, services, stock
  4. `trainer/` — Assigned members isolation, workout builder & rest timer, South Indian/Veg/Non-Veg diets, assessments, commissions
  5. `receptionist/` — QR/Member ID check-in desk, walk-in leads, registrations, renewals, bookings, POS
  6. `accountant/` — Decimal-safe billing, GST invoices, income/expenses, P&L, payroll & payslips
  7. `inventory-manager/` — Stock transactions, batch/expiry alerts, suppliers, POs, SKU barcodes
  8. `staff/` — Shift attendance, equipment maintenance, lockers, payslips
  9. `member/` — Digital QR ID card, renewals, workouts, diet, progress charts, bookings, shop, invoices, referrals
- **Backend & Security** (`supabase/`):
  - 8 SQL migrations (`001`–`008`) + `seed.sql`
  - Strict PostgreSQL Row Level Security (`006_rls_policies_and_security.sql`)
  - Atomic transactional RPCs preventing negative stock, booking capacity overflow, and duplicate/expired check-ins (`007_rpc_transactions_views_triggers.sql`)
  - 5 Edge Functions (`razorpay-create-order`, `razorpay-verify-payment`, `razorpay-webhook`, `whatsapp-notify`, `ai-assistant`)

## Quick Start
1. Serve `GYM360/` over HTTP:
   ```bash
   cd GYM360
   python -m http.server 8080
   ```
2. Open `http://localhost:8080/index.html` for the Customer Website or `http://localhost:8080/login.html` to access all 9 role portals in Sandbox Mode.
3. For live production deployment, follow [docs/INSTALLATION.md](docs/INSTALLATION.md) and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Documentation Index
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [Role & Permission Matrix](docs/ROLE_PERMISSION_MATRIX.md)
- [API & Edge Functions](docs/API_DOCUMENTATION.md)
- [Installation Guide](docs/INSTALLATION.md)
- [Deployment & Security Checklist](docs/DEPLOYMENT.md)
- [Feature Tracker](TASKS.md)
