# GYM 360 — Database Schema Documentation

## Overview
The GYM 360 PostgreSQL schema (`supabase/migrations/001`–`007`) implements a strict **multi-tenant, multi-branch SaaS architecture**. Every tenant-scoped record includes `gym_id` (foreign key to `public.gyms`) and, where operational, `branch_id` (foreign key to `public.branches`).

## Migration Files
1. `001_core_multi_tenant_auth.sql` — `subscription_plans`, `gyms`, `subscriptions`, `branches`, `profiles`, `roles`, `permissions`, `role_permissions`, `user_roles`, `gym_users`
2. `002_members_memberships_attendance_crm.sql` — `staff`, `trainers`, `members`, `membership_plans`, `memberships`, `membership_freezes`, `attendance`, `leads`, `lead_followups`
3. `003_fitness_workouts_diet_assessments.sql` — `exercises`, `workout_plans`, `workout_plan_items`, `workout_logs`, `diet_plans`, `diet_plan_items`, `nutrition_logs`, `body_assessments`, `progress_photos`, `fitness_goals`
4. `004_commerce_inventory_services_bookings.sql` — `product_categories`, `products`, `product_variants`, `inventory`, `stock_transactions`, `suppliers`, `purchase_orders`, `purchase_order_items`, `orders`, `order_items`, `services`, `service_packages`, `service_slots`, `bookings`
5. `005_operations_finance_payroll_comms_ai.sql` — `equipment`, `maintenance_records`, `lockers`, `locker_allocations`, `invoices`, `invoice_items`, `payments`, `refunds`, `income`, `expenses`, `payroll`, `commissions`, `referrals`, `loyalty_transactions`, `support_tickets`, `ticket_messages`, `notification_templates`, `notifications`, `ai_usage`, `ai_history`, `audit_logs`, `settings`
6. `006_rls_policies_and_security.sql` — Row Level Security enabled on every table + `is_super_admin()`, `has_gym_role()`, `is_gym_staff()`, `current_member_id()`, `current_trainer_id()` helper functions
7. `007_rpc_transactions_views_triggers.sql` — Atomic RPCs (`place_product_order_atomic`, `book_service_slot_atomic`, `member_checkin_atomic`) and `v_gym_financial_summary` view

## Integrity & Concurrency Guarantees
- **Negative Stock Prevention**: `inventory.current_stock >= 0` check constraint + `FOR UPDATE` row locking inside `place_product_order_atomic`.
- **Booking Capacity & Duplicate Prevention**: `service_slots.booked_count <= capacity` + unique constraint `(service_id, branch_id, slot_date, start_time)` + `FOR UPDATE` row lock inside `book_service_slot_atomic`.
- **Financial Precision**: All monetary columns use `NUMERIC(12,2)` (and `NUMERIC(5,2)` for tax/discount percentages). Computed `net_pay` and `bmi` use PostgreSQL generated columns.
- **Sensitive Health Privacy**: `body_assessments` and `progress_photos` are restricted by RLS to the member themselves, their explicitly assigned trainer, or authorized gym admins.
