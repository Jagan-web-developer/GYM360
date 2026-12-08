# Changelog

## Unreleased
- Fixed weekly class dates, Saturday timing, persistent booking status, and stored cancellations; Sunday remains a rest day.
- Added validated registration/enquiry submissions with duplicate email/phone protection and clear sandbox messages.
- Added migration `008` for atomic website registration and member-owned weekly bookings, plus public gym/branch configuration.
- Added regression checks: `node tests/unit-tests.mjs` and `node tests/website-tests.mjs`.

## [2.0.0] - 2026-12-05
### Added — Complete Multi-Tenant AI-Powered SaaS Upgrade
- **Database & Security**: 7 PostgreSQL SQL migrations (`001`–`007`) covering 60+ normalized tables, multi-tenant `gym_id` + `branch_id` isolation, strict RLS policies, atomic RPCs for checkout/inventory/bookings/attendance, and sample `seed.sql`.
- **Edge Functions**: Deno/TypeScript Supabase Edge Functions for `razorpay-create-order`, `razorpay-verify-payment`, `razorpay-webhook`, `whatsapp-notify`, and `ai-assistant`.
- **9 Role Dashboards**: Dedicated portals for Super Admin, Gym Admin, Branch Manager, Trainer, Receptionist, Accountant, Inventory Manager, Staff, and Member/Customer.
- **UI/UX & Animations**: GSAP + ScrollTrigger, Chart.js analytics, Lucide icons, Light/Dark mode, full English & Tamil (`தமிழ்`) translation, skeleton loaders, glassmorphism cards, `prefers-reduced-motion` support.
- **Preserved & Upgraded Customer Site**: All original features (16-exercise AI Motion Studio canvas, BMI gauge, Mon–Sun schedule, Lightbox gallery, workout programs) preserved and connected to dynamic backend services, products, trainers, facilities, testimonials, FAQ, cart, and AI chatbot.
- **PWA & Exports**: Installable Web App Manifest, safe Service Worker, offline fallback, QR & Barcode SVG generators, and CSV / Excel / PDF-Print exports.

## [1.0.0] - Original Integrated Prototype
- Single-file `index.html` customer demo + `admin/index.html` LocalStorage prototype (`GYM360-original/`).
