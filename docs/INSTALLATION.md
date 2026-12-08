# GYM 360 — Installation Guide

## Prerequisites
- A modern browser (Chrome, Edge, Firefox, Safari)
- Python 3 or Node.js (for serving static files locally over HTTP)
- A Supabase project (optional for Sandbox UI preview, required for live multi-tenant production)
- Supabase CLI (`npm i -g supabase`) to push SQL migrations & deploy Edge Functions

## Local Quick Start (Sandbox & Development)
1. Serve the `GYM360/` directory over HTTP (ES modules and Service Workers require HTTP/HTTPS, not `file://`):
   ```bash
   cd GYM360
   python -m http.server 8080
   ```
   Or using Node:
   ```bash
   npx serve . -l 8080
   ```
2. Open `http://localhost:8080` for the Customer Website, or `http://localhost:8080/login.html` to sign in as any of the 9 roles in Sandbox Mode.

## Connecting Live Supabase Backend
1. Open `config/env.js` (or inject `window.__GYM360_ENV__`) and set your **public** `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `RAZORPAY_KEY_ID`.
2. Push migrations `001` through `008` and `seed.sql` to your Supabase PostgreSQL instance:
   ```bash
   supabase link --project-ref <your-project-ref>
   supabase db push
   ```
   For the public registration, enquiry, and weekly class forms, also set `PUBLIC_GYM_ID` and `PUBLIC_BRANCH_ID` in `window.__GYM360_ENV__` before the module script loads (or set their fallback values in `config/env.js`). Use the actual UUIDs from your `gyms` and `branches` tables; sandbox IDs such as `gym-1` are not live database IDs. The branch must belong to an active/trial gym and be active.

   Migration `008` adds validated submission RPCs. Registration creates a pending member and a CRM lead in one transaction and rejects an existing email or phone within that gym. It does not create a Supabase Auth login or activate a paid membership. Weekly bookings use the India calendar; live booking requires a signed-in account linked through `members.user_id` with an active membership covering the class date. Sunday is a rest day. Cancellations are stored and booking status is restored on refresh. Sandbox guest bookings are identified in the current browser.
3. Set server-only secrets in Supabase (see `.env.example`):
   ```bash
   supabase secrets set RAZORPAY_KEY_ID=rzp_test_xxx RAZORPAY_KEY_SECRET=xxx RAZORPAY_WEBHOOK_SECRET=xxx AI_API_KEY=xxx WHATSAPP_ACCESS_TOKEN=xxx WHATSAPP_PHONE_NUMBER_ID=xxx
   ```
4. Deploy Edge Functions:
   ```bash
   supabase functions deploy razorpay-create-order razorpay-verify-payment razorpay-webhook whatsapp-notify ai-assistant
   ```
