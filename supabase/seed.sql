-- ============================================================================
-- GYM 360 Sample Seed Data (Multi-Tenant Demo Dataset)
-- ============================================================================

-- 1. Roles
INSERT INTO public.roles (code, name, description, hierarchy_level) VALUES
  ('super_admin', 'Super Admin', 'SaaS Platform Owner', 100),
  ('gym_admin', 'Gym Admin', 'Gym Owner / Tenant Admin', 90),
  ('branch_manager', 'Branch Manager', 'Single/Multi-Branch Operations Manager', 80),
  ('accountant', 'Accountant', 'Billing, GST, P&L and Payroll Finance', 70),
  ('inventory_manager', 'Inventory Manager', 'Stock, Suppliers, Purchase Orders', 65),
  ('trainer', 'Trainer', 'Workouts, Diets, Assessments & Assigned Members', 60),
  ('receptionist', 'Receptionist', 'Front Desk, Enquiries, Check-In & Receipts', 50),
  ('staff', 'Staff', 'General Gym Staff & Shift Operations', 40),
  ('member', 'Member / Customer', 'Self-Service Member Portal', 10)
ON CONFLICT (code) DO NOTHING;

-- 2. SaaS Subscription Plans
INSERT INTO public.subscription_plans (code, name, description, price_monthly, price_annual, max_branches, max_members, max_staff, storage_limit_mb, ai_token_limit, features) VALUES
  ('starter', 'Starter Gym', 'Single branch essential gym management', 1999, 19190, 1, 250, 15, 2048, 50000, '{"ai_suite":false,"whatsapp":false,"pos":true}'::jsonb),
  ('growth', 'Growth Multi-Branch', 'Multi-branch + E-Commerce + Dynamic Services + AI Insights', 4999, 47990, 5, 1500, 75, 10240, 250000, '{"ai_suite":true,"whatsapp":true,"pos":true}'::jsonb),
  ('enterprise', 'Enterprise Franchise', 'Unlimited branches, priority AI & custom integrations', 9999, 95990, 50, 25000, 500, 102400, 1000000, '{"ai_suite":true,"whatsapp":true,"pos":true,"biometric":true}'::jsonb)
ON CONFLICT (code) DO NOTHING;

-- 3. Sample Tenants (2 Gyms to prove strict multi-tenant isolation)
WITH sp AS (SELECT id FROM public.subscription_plans WHERE code = 'growth' LIMIT 1)
INSERT INTO public.gyms (id, slug, name, email, phone, gstin, city, state, status, subscription_plan_id) VALUES
  ('11111111-1111-1111-1111-111111111111', 'gym360-chennai', 'GYM 360 Flagship Arena', 'hello@gym360.example', '+91 98765 43210', '33AABCG3600A1Z5', 'Chennai', 'Tamil Nadu', 'active', (SELECT id FROM sp)),
  ('22222222-2222-2222-2222-222222222222', 'ironpulse-coimbatore', 'IronPulse Fitness Club', 'owner@ironpulse.example', '+91 98765 11122', '33AAACI9900B1Z2', 'Coimbatore', 'Tamil Nadu', 'active', (SELECT id FROM sp))
ON CONFLICT (slug) DO NOTHING;

-- 4. Branches
INSERT INTO public.branches (id, gym_id, code, name, phone, city, is_main) VALUES
  ('b1111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'CHN-ANN', 'Anna Nagar Main Branch', '+91 98765 43210', 'Chennai', TRUE),
  ('b1111111-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'CHN-VEL', 'Velachery Express Studio', '+91 98765 43211', 'Chennai', FALSE),
  ('b2222222-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'CBE-RS', 'RS Puram Hub', '+91 98765 11122', 'Coimbatore', TRUE)
ON CONFLICT (gym_id, code) DO NOTHING;

-- 5. Membership Plans for Gym 1 (matching preserved Basic / Pro / Premium + extended types)
INSERT INTO public.membership_plans (gym_id, branch_id, name, plan_type, duration_days, price, benefits, is_featured) VALUES
  ('11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'Basic', 'monthly', 30, 999, '["Full gym floor access","Standard strength equipment","Locker & shower access","BMI & plan builder access"]'::jsonb, FALSE),
  ('11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'Pro', 'monthly', 30, 1499, '["All Basic features included","Unlimited group HIIT & Yoga classes","Weekly split booking priority","Progress & workout tracking"]'::jsonb, TRUE),
  ('11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'Premium', 'monthly', 30, 1999, '["All Pro features included","1-on-1 monthly coaching check-in","Custom mobility & recovery sessions","Guest pass (2x / month)"]'::jsonb, FALSE),
  ('11111111-1111-1111-1111-111111111111', NULL, 'Annual Elite Transformation', 'annual', 365, 17999, '["All-branch access","Quarterly body composition scan","4 Steam & Sauna passes/mo","Dedicated trainer check-in"]'::jsonb, FALSE),
  ('11111111-1111-1111-1111-111111111111', NULL, '7-Day Free Trial', 'trial', 7, 0, '["Gym floor access","1 Group HIIT or Yoga trial","BMI screening"]'::jsonb, FALSE);

-- 6. Staff & Trainers
INSERT INTO public.staff (id, gym_id, branch_id, employee_code, full_name, role_title, department, phone, base_salary, overtime_rate) VALUES
  ('s1111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'EMP-001', 'Vikram Raj', 'Head Strength Coach', 'Training', '9840011001', 38000, 350),
  ('s1111111-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'EMP-002', 'Meera Krishnan', 'Yoga & Nutrition Specialist', 'Wellness', '9840011002', 32000, 300),
  ('s1111111-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'EMP-003', 'Santhosh R', 'Front Desk Executive', 'Reception', '9840011003', 20000, 180);

INSERT INTO public.trainers (id, gym_id, branch_id, staff_id, full_name, specialization, experience_years, commission_pct, rating_avg) VALUES
  ('t1111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 's1111111-1111-1111-1111-111111111111', 'Vikram Raj', 'Strength, Hypertrophy & Powerlifting', 8, 25.00, 4.90),
  ('t1111111-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 's1111111-2222-2222-2222-222222222222', 'Meera Krishnan', 'HIIT, Mobility, Yoga & Fat Loss', 6, 20.00, 4.85);

-- 7. Members (preserving original Arun Kumar & Priya S + Aarav & Diya)
INSERT INTO public.members (id, gym_id, branch_id, member_code, full_name, email, phone, assigned_trainer_id, fitness_goal, health_consent_given, referral_code, status) VALUES
  ('m1111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'GYM001', 'Arun Kumar', 'arun@example.com', '9000000001', 't1111111-1111-1111-1111-111111111111', 'Strength & Muscle', TRUE, 'REF-ARUN01', 'active'),
  ('m1111111-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'GYM002', 'Priya S', 'priya@example.com', '9000000002', 't1111111-2222-2222-2222-222222222222', 'Weight Loss & Cardio', TRUE, 'REF-PRIYA02', 'active'),
  ('m1111111-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'b1111111-2222-2222-2222-222222222222', 'GYM003', 'Diya Nair', 'diya@example.com', '9000000004', 't1111111-2222-2222-2222-222222222222', 'General Fitness', TRUE, 'REF-DIYA03', 'active');

INSERT INTO public.memberships (gym_id, branch_id, member_id, plan_name, start_date, end_date, price_paid, status) VALUES
  ('11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'm1111111-1111-1111-1111-111111111111', 'Pro Monthly', CURRENT_DATE - INTERVAL '5 days', CURRENT_DATE + INTERVAL '25 days', 1499, 'active'),
  ('11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'm1111111-2222-2222-2222-222222222222', 'Premium Monthly', CURRENT_DATE - INTERVAL '10 days', CURRENT_DATE + INTERVAL '20 days', 1999, 'active');

-- 8. Product Categories, Products & Inventory (Food + Equipment)
INSERT INTO public.product_categories (id, gym_id, name, category_group) VALUES
  ('c1111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'Food & Nutrition', 'food'),
  ('c1111111-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'Gym Equipment & Gear', 'equipment')
ON CONFLICT (gym_id, name) DO NOTHING;

INSERT INTO public.products (id, gym_id, branch_id, category_id, category_name, sku, barcode, name, price, cost_price, gst_pct) VALUES
  ('p1111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'c1111111-1111-1111-1111-111111111111', 'Food', 'FD-BAR-01', '890100000101', 'Protein Bar (Dark Choco 20g)', 120, 75, 12),
  ('p1111111-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'c1111111-1111-1111-1111-111111111111', 'Food', 'FD-WHEY-02', '890100000102', 'Whey Protein Isolate 1kg', 2699, 1950, 18),
  ('p1111111-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'c1111111-2222-2222-2222-222222222222', 'Equipment', 'EQ-BAND-01', '890100000201', 'Resistance Band Pro Set', 450, 260, 18),
  ('p1111111-4444-4444-4444-444444444444', '11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'c1111111-2222-2222-2222-222222222222', 'Equipment', 'EQ-BELT-02', '890100000202', 'Leather Lifting Belt', 1450, 880, 18)
ON CONFLICT (gym_id, sku) DO NOTHING;

INSERT INTO public.inventory (gym_id, branch_id, product_id, opening_stock, current_stock, min_stock_level, batch_number, expires_on) VALUES
  ('11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'p1111111-1111-1111-1111-111111111111', 40, 30, 10, 'BATCH-PB-26A', CURRENT_DATE + INTERVAL '180 days'),
  ('11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'p1111111-2222-2222-2222-222222222222', 15, 4, 6, 'BATCH-WP-26B', CURRENT_DATE + INTERVAL '300 days'),
  ('11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'p1111111-3333-3333-3333-333333333333', 20, 12, 5, 'BATCH-EQ-01', NULL),
  ('11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'p1111111-4444-4444-4444-444444444444', 10, 8, 3, 'BATCH-EQ-02', NULL)
ON CONFLICT (gym_id, branch_id, product_id) DO NOTHING;

-- 9. Default Dynamic Services (11 Services from Specification)
INSERT INTO public.services (gym_id, branch_id, name, category, description, price, duration_minutes, max_capacity, is_membership_addon, status) VALUES
  ('11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'Steam Bath', 'Recovery', 'Relaxing post-workout steam recovery chamber', 300, 20, 4, TRUE, 'active'),
  ('11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'Sauna', 'Recovery', 'Dry heat cedar sauna therapy', 350, 25, 4, TRUE, 'active'),
  ('11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'Swimming Pool', 'Aquatics', 'Temperature-controlled 25m lap pool session', 400, 60, 16, TRUE, 'active'),
  ('11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'Sports Massage', 'Recovery', 'Deep-tissue sports recovery massage', 1200, 45, 2, FALSE, 'active'),
  ('11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'Yoga', 'Group Class', 'Guided Vinyasa & mobility flow', 250, 60, 20, TRUE, 'active'),
  ('11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'Zumba', 'Group Class', 'High-energy dance cardio group workout', 250, 50, 25, TRUE, 'active'),
  ('11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'CrossFit', 'Functional', 'High-intensity functional strength WOD', 450, 60, 15, TRUE, 'active'),
  ('11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'Personal Training (1-on-1)', 'Coaching', 'Dedicated 1-on-1 certified coach session', 800, 60, 1, FALSE, 'active'),
  ('11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'Physiotherapy', 'Clinical Rehab', 'Injury assessment & mobility rehabilitation', 950, 45, 2, FALSE, 'active'),
  ('11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'Group Fitness Class', 'Group Class', 'Daily strength & conditioning group batch', 200, 50, 24, TRUE, 'active'),
  ('11111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'Locker Rental', 'Facility', 'Dedicated monthly personal locker access', 250, 43200, 50, TRUE, 'active');

-- 10. Global Exercises Library (synced with Motion Studio keys)
INSERT INTO public.exercises (gym_id, slug, name, muscle_group, difficulty, category, equipment, motion_key) VALUES
  (NULL, 'squats', 'Barbell Squats', 'Legs & Glutes', 'intermediate', 'strength', 'Barbell', 'squats'),
  (NULL, 'deadlifts', 'Deadlifts', 'Posterior Chain', 'advanced', 'strength', 'Barbell', 'deadlifts'),
  (NULL, 'bench', 'Bench Press', 'Chest & Triceps', 'intermediate', 'hypertrophy', 'Dumbbells / Barbell', 'bench'),
  (NULL, 'pullups', 'Pull-ups', 'Back & Biceps', 'intermediate', 'strength', 'Pull-up Bar', 'pullups'),
  (NULL, 'shoulder', 'Overhead Shoulder Press', 'Shoulders', 'intermediate', 'strength', 'Barbell', 'shoulder'),
  (NULL, 'lunges', 'Walking Lunges', 'Quads & Glutes', 'beginner', 'strength', 'Bodyweight / Dumbbells', 'lunges'),
  (NULL, 'rows', 'Dumbbell Rows', 'Upper Back', 'beginner', 'hypertrophy', 'Dumbbell', 'rows'),
  (NULL, 'hipthrust', 'Barbell Hip Thrusts', 'Glutes & Hamstrings', 'intermediate', 'hypertrophy', 'Barbell & Bench', 'hipthrust'),
  (NULL, 'burpees', 'Burpees', 'Full Body', 'intermediate', 'hiit', 'Bodyweight', 'burpees'),
  (NULL, 'climbers', 'Mountain Climbers', 'Core & Cardio', 'beginner', 'cardio', 'Bodyweight', 'climbers'),
  (NULL, 'jumprope', 'Jump Rope', 'Cardio & Calves', 'beginner', 'cardio', 'Jump Rope', 'jumprope'),
  (NULL, 'hiit', 'HIIT Star Jumps', 'Full Body Conditioning', 'beginner', 'hiit', 'Bodyweight', 'hiit');
