# GYM 360 — API & Edge Functions Documentation

## 1. Supabase RPC Endpoints (PostgreSQL Transactional Functions)
Called via `supabase.rpc(name, params)`:

### `place_product_order_atomic`
- **Purpose**: Atomically creates an order, decrements branch/gym inventory with `FOR UPDATE` row lock (preventing negative stock), records `stock_transactions`, calculates GST, and logs cash/UPI POS income.
- **Params**: `p_gym_id`, `p_branch_id`, `p_member_id`, `p_customer_name`, `p_customer_email`, `p_channel` (`'online'|'pos'`), `p_fulfillment` (`'pickup'|'delivery'`), `p_payment_method`, `p_items` (`[{ product_id, quantity }]`).

### `book_service_slot_atomic`
- **Purpose**: Atomically checks duplicate bookings, locks `service_slots` row `FOR UPDATE`, prevents capacity overflow (places on `waitlisted` if full), and inserts `bookings`.
- **Params**: `p_gym_id`, `p_branch_id`, `p_service_id`, `p_member_id`, `p_customer_name`, `p_customer_email`, `p_booking_date`, `p_slot_time`.

### `member_checkin_atomic`
- **Purpose**: Validates active member status and active non-expired membership, prevents duplicate check-ins on the same day without check-out, and writes `attendance`.
- **Params**: `p_gym_id`, `p_branch_id`, `p_identifier` (member code, phone, or QR token), `p_method` (`'manual'|'qr'|'member_code'|'phone'|'biometric'`).

### `submit_website_request` (migration 008)
- **Purpose**: Validates an anonymous website registration or enquiry for an active/trial gym and its active branch. Registration inserts a pending member and CRM lead atomically; normalized duplicate email/phone checks run under a gym row lock. Returns no member data.
- **Params**: `p_gym_id`, `p_branch_id`, `p_kind` (`registration|enquiry`), `p_name`, `p_email`, `p_phone`, `p_goal`, `p_message`, `p_consent`.
- **Access**: `anon` and `authenticated`; no anonymous table-read policies are added.

### `website_weekly_schedule` (migration 008)
- **Purpose**: Lists, books, or cancels the caller's weekly training bookings. Uses `auth.uid()` to resolve the member, locks that member for concurrent requests, and requires an active membership covering the date when booking. Dates follow the India calendar, Sunday is rest, and Saturday uses 08:00. Returns the caller's upcoming confirmed weekly bookings as JSON.
- **Params**: `p_gym_id`, `p_branch_id`, `p_action` (`list|book|cancel`), `p_day` (`MON`–`SAT`, null for listing), `p_date` (upcoming matching date, null for listing).
- **Access**: `authenticated` only; callers cannot supply another member's ID.

## 2. Supabase Edge Functions

### `POST /functions/v1/razorpay-create-order`
- Creates a Razorpay order server-side using `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET` (integer paise) and inserts a `created` row in `public.payments`.

### `POST /functions/v1/razorpay-verify-payment`
- Verifies HMAC-SHA256 signature (`razorpay_order_id|razorpay_payment_id`) server-side, checks idempotency to prevent duplicate processing, marks payment `captured`, reconciles `invoices`/`orders`, and records `income`.

### `POST /functions/v1/razorpay-webhook`
- Validates `x-razorpay-signature` webhook header against `RAZORPAY_WEBHOOK_SECRET` for asynchronous payment capture/failure reconciliation.

### `POST /functions/v1/whatsapp-notify`
- Checks user `whatsapp_opt_in` preference, sends template or text messages via Meta WhatsApp Business Cloud API, and logs delivery status in `public.notifications`.

### `POST /functions/v1/ai-assistant`
- Enforces tenant `ai_token_limit`, calls Gemini API server-side using `AI_API_KEY`, logs token usage to `public.ai_usage` and `public.ai_history`, and returns structured AI output.
