# AGENTS.md — GYM 360 Development Guidelines

## Architecture Rules
1. **No Frontend Frameworks**: Use strictly HTML5, CSS3, and Vanilla JavaScript ES6+ (`<script type="module">`). Do NOT introduce React, Next.js, Vue, Angular, or build bundlers that break static hosting.
2. **File Separation**: Keep HTML, CSS (`assets/css/`), and JS (`assets/js/`, `modules/`, `components/`) cleanly separated.
3. **Database & Security**:
   - Primary backend is **Supabase** (PostgreSQL + Auth + Realtime + Storage + Edge Functions).
   - Never expose `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_SECRET`, `WHATSAPP_ACCESS_TOKEN`, or `AI_API_KEY` in frontend files. All secrets belong exclusively in Supabase Edge Function environment secrets.
   - Never rely solely on frontend UI checks for permissions; every table has PostgreSQL Row Level Security (`006_rls_policies_and_security.sql`) and atomic RPC functions (`007_rpc_transactions_views_triggers.sql`).
   - All financial math must use integer paise/cents (`Math.round(amount * 100)`) or `Decimal`-safe helpers in `modules/finance.js` and `NUMERIC(12,2)` in PostgreSQL.
4. **Sandbox / Local Fallback**:
   - When `config/env.js` has empty Supabase credentials (`SUPABASE_URL === ''`), `assets/js/supabase-client.js` automatically runs in **Sandbox Mode** so every UI workflow remains inspectable locally without crashing, while clearly displaying a `SANDBOX MODE (Configure Supabase in config/env.js)` badge. Never pretend Sandbox Mode is a live payment or live AI call.
5. **Preserved Features**:
   - Preserve the customer landing experience (`index.html`), `#101411` / `#191F1B` / `#B5F65B` / `#EEF5EF` palette, and the 16-exercise HTML5 Canvas Pro Studio AI Motion Demo Engine (`assets/js/motion-studio.js`).
6. **PWA Safety**:
   - `service-worker.js` caches only public static assets (`css`, `js`, `icons`, `offline.html`). Never cache Supabase REST responses, Auth tokens, or payment payloads.
