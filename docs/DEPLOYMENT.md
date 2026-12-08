# GYM 360 — Production Deployment & Security Checklist

## Static Frontend Hosting
Because GYM 360 uses pure HTML5, CSS3, and ES6+ Vanilla JavaScript with zero build step, you can deploy the `jahan projact GYM/` root folder directly to:
- **Cloudflare Pages** / **Netlify** / **Vercel Static** / **Supabase Storage + CDN** / **Nginx**

## Production Security Checklist
1. **Secrets Isolation**: Confirm `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_SECRET`, `WHATSAPP_ACCESS_TOKEN`, and `AI_API_KEY` exist ONLY in Supabase Edge Function Secrets — never in `config/env.js`.
2. **RLS Verification**: Verify Row Level Security is enabled on all tables (`SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public'`).
3. **Storage Buckets**: Create private Supabase Storage buckets (`progress-photos`, `member-docs`) with signed URL access only, and public bucket (`gym-media`) for public images.
4. **Razorpay Webhook**: Point Razorpay Dashboard Webhook URL to `https://<project-ref>.supabase.co/functions/v1/razorpay-webhook` for `payment.captured` and `payment.failed`.
5. **PWA HTTPS**: Ensure HTTPS is enabled so `service-worker.js` and Web Push notifications register cleanly.
6. **Backups**: Enable Supabase Point-in-Time Recovery (PITR) or automated daily pg_dump backups, plus JSON/CSV exports from Super Admin Settings.
