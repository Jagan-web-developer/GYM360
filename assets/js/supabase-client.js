import { ENV, isSupabaseConfigured } from '../../config/env.js';

let supabaseInstance = null;

export async function getSupabase() {
  if (!isSupabaseConfigured()) return null;
  if (supabaseInstance) return supabaseInstance;
  const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
  supabaseInstance = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true }
  });
  return supabaseInstance;
}

const SANDBOX_KEY = 'gym360_sandbox_v2';
const SESSION_KEY = 'gym360_sandbox_session';

export const ROLES = [
  { code: 'super_admin', label: 'Super Admin', path: 'super-admin/' },
  { code: 'gym_admin', label: 'Gym Admin', path: 'gym-admin/' },
  { code: 'branch_manager', label: 'Branch Manager', path: 'branch-manager/' },
  { code: 'trainer', label: 'Trainer', path: 'trainer/' },
  { code: 'receptionist', label: 'Receptionist', path: 'receptionist/' },
  { code: 'accountant', label: 'Accountant', path: 'accountant/' },
  { code: 'inventory_manager', label: 'Inventory Manager', path: 'inventory-manager/' },
  { code: 'staff', label: 'Staff', path: 'staff/' },
  { code: 'member', label: 'Member / Customer', path: 'member/' }
];

const INITIAL_SANDBOX = {
  gyms: [
    { id: 'gym-1', slug: 'gym360-chennai', name: 'GYM 360 Flagship Arena', owner: 'Raghav Menon', email: 'hello@gym360.example', city: 'Chennai', plan: 'Growth Multi-Branch', status: 'active', trial_ends_at: '2026-12-31', ai_tokens_used: 18400, ai_token_limit: 250000, storage_used_mb: 640, storage_limit_mb: 10240, monthly_fee: 4999 },
    { id: 'gym-2', slug: 'ironpulse-coimbatore', name: 'IronPulse Fitness Club', owner: 'Karthik V', email: 'owner@ironpulse.example', city: 'Coimbatore', plan: 'Starter Gym', status: 'trial', trial_ends_at: '2026-12-19', ai_tokens_used: 3200, ai_token_limit: 50000, storage_used_mb: 120, storage_limit_mb: 2048, monthly_fee: 1999 },
    { id: 'gym-3', slug: 'titan-madurai', name: 'Titan Barbell Studio', owner: 'Surya Prakash', email: 'surya@titan.example', city: 'Madurai', plan: 'Enterprise Franchise', status: 'pending', trial_ends_at: '2026-12-25', ai_tokens_used: 0, ai_token_limit: 1000000, storage_used_mb: 45, storage_limit_mb: 102400, monthly_fee: 9999 }
  ],
  subscription_plans: [
    { id: 'sp-1', code: 'starter', name: 'Starter Gym', price_monthly: 1999, price_annual: 19190, max_branches: 1, max_members: 250, ai_token_limit: 50000, storage_limit_mb: 2048, active: true },
    { id: 'sp-2', code: 'growth', name: 'Growth Multi-Branch', price_monthly: 4999, price_annual: 47990, max_branches: 5, max_members: 1500, ai_token_limit: 250000, storage_limit_mb: 10240, active: true },
    { id: 'sp-3', code: 'enterprise', name: 'Enterprise Franchise', price_monthly: 9999, price_annual: 95990, max_branches: 50, max_members: 25000, ai_token_limit: 1000000, storage_limit_mb: 102400, active: true }
  ],
  branches: [
    { id: 'br-1', gym_id: 'gym-1', code: 'CHN-ANN', name: 'Anna Nagar Main Branch', city: 'Chennai', phone: '+91 98765 43210', capacity: 120, is_main: true, is_active: true },
    { id: 'br-2', gym_id: 'gym-1', code: 'CHN-VEL', name: 'Velachery Express Studio', city: 'Chennai', phone: '+91 98765 43211', capacity: 80, is_main: false, is_active: true }
  ],
  staff: [
    { id: 'st-1', gym_id: 'gym-1', branch_id: 'br-1', employee_code: 'EMP-001', full_name: 'Vikram Raj', role_title: 'Head Strength Coach', department: 'Training', phone: '9840011001', shift: 'Morning (6AM-2PM)', base_salary: 38000, overtime_rate: 350, status: 'active' },
    { id: 'st-2', gym_id: 'gym-1', branch_id: 'br-1', employee_code: 'EMP-002', full_name: 'Meera Krishnan', role_title: 'Yoga & Nutrition Specialist', department: 'Wellness', phone: '9840011002', shift: 'Evening (2PM-10PM)', base_salary: 32000, overtime_rate: 300, status: 'active' },
    { id: 'st-3', gym_id: 'gym-1', branch_id: 'br-2', employee_code: 'EMP-003', full_name: 'Santhosh R', role_title: 'Front Desk Executive', department: 'Reception', phone: '9840011003', shift: 'Morning (6AM-2PM)', base_salary: 20000, overtime_rate: 180, status: 'active' }
  ],
  trainers: [
    { id: 'tr-1', gym_id: 'gym-1', branch_id: 'br-1', full_name: 'Vikram Raj', specialization: 'Strength, Hypertrophy & Powerlifting', experience_years: 8, commission_pct: 25, rating: 4.9, availability: 'Mon-Sat 6AM-8PM', active: true },
    { id: 'tr-2', gym_id: 'gym-1', branch_id: 'br-1', full_name: 'Meera Krishnan', specialization: 'HIIT, Mobility, Yoga & Fat Loss', experience_years: 6, commission_pct: 20, rating: 4.85, availability: 'Mon-Sat 7AM-7PM', active: true }
  ],
  members: [
    { id: 'mem-1', gym_id: 'gym-1', branch_id: 'br-1', member_code: 'GYM001', full_name: 'Arun Kumar', email: 'arun@example.com', phone: '9000000001', emergency_contact: 'Suresh Kumar (9000009901)', trainer_id: 'tr-1', goal: 'Strength & Muscle', health_consent: true, health_notes: 'No knee injuries', referral_code: 'REF-ARUN01', loyalty_points: 650, status: 'active', family_group: 'FAM-01' },
    { id: 'mem-2', gym_id: 'gym-1', branch_id: 'br-1', member_code: 'GYM002', full_name: 'Priya S', email: 'priya@example.com', phone: '9000000002', emergency_contact: 'Lakshmi S (9000009902)', trainer_id: 'tr-2', goal: 'Weight Loss & Cardio', health_consent: true, health_notes: 'Vegetarian diet preference', referral_code: 'REF-PRIYA02', loyalty_points: 420, status: 'active', family_group: '' },
    { id: 'mem-3', gym_id: 'gym-1', branch_id: 'br-2', member_code: 'GYM003', full_name: 'Diya Nair', email: 'diya@example.com', phone: '9000000004', emergency_contact: 'Mohan Nair (9000009904)', trainer_id: 'tr-2', goal: 'General Fitness', health_consent: true, health_notes: 'Peanut allergy', referral_code: 'REF-DIYA03', loyalty_points: 200, status: 'active', family_group: '' },
    { id: 'mem-4', gym_id: 'gym-2', branch_id: 'br-cbe', member_code: 'IP-101', full_name: 'Other Gym Member (Isolated)', email: 'other@ironpulse.example', phone: '9111111111', emergency_contact: '', trainer_id: '', goal: 'Strength', health_consent: false, health_notes: '', referral_code: 'REF-IP101', loyalty_points: 0, status: 'active', family_group: '' }
  ],
  membership_plans: [
    { id: 'mp-1', gym_id: 'gym-1', name: 'Basic', plan_type: 'monthly', duration_days: 30, price: 999, gst_pct: 18, benefits: ['Full gym floor access', 'Standard strength equipment', 'Locker & shower access', 'BMI & plan builder access'], featured: false, active: true },
    { id: 'mp-2', gym_id: 'gym-1', name: 'Pro', plan_type: 'monthly', duration_days: 30, price: 1499, gst_pct: 18, benefits: ['All Basic features included', 'Unlimited group HIIT & Yoga classes', 'Weekly split booking priority', 'Progress & workout tracking'], featured: true, active: true },
    { id: 'mp-3', gym_id: 'gym-1', name: 'Premium', plan_type: 'monthly', duration_days: 30, price: 1999, gst_pct: 18, benefits: ['All Pro features included', '1-on-1 monthly coaching check-in', 'Custom mobility & recovery sessions', 'Guest pass (2x / month)'], featured: false, active: true },
    { id: 'mp-4', gym_id: 'gym-1', name: 'Annual Elite', plan_type: 'annual', duration_days: 365, price: 17999, gst_pct: 18, benefits: ['All-branch access', 'Quarterly body scan', '4 Steam & Sauna passes/mo'], featured: false, active: true },
    { id: 'mp-5', gym_id: 'gym-1', name: '7-Day Free Trial', plan_type: 'trial', duration_days: 7, price: 0, gst_pct: 0, benefits: ['Gym floor access', '1 Group class', 'BMI screening'], featured: false, active: true }
  ],
  memberships: [
    { id: 'ms-1', gym_id: 'gym-1', branch_id: 'br-1', member_id: 'mem-1', member_code: 'GYM001', member_name: 'Arun Kumar', plan_name: 'Pro', plan_type: 'monthly', start_date: '2026-11-20', end_date: '2026-12-20', price_paid: 1499, auto_renew: true, status: 'active' },
    { id: 'ms-2', gym_id: 'gym-1', branch_id: 'br-1', member_id: 'mem-2', member_code: 'GYM002', member_name: 'Priya S', plan_name: 'Premium', plan_type: 'monthly', start_date: '2026-11-10', end_date: '2026-12-10', price_paid: 1999, auto_renew: false, status: 'active' },
    { id: 'ms-3', gym_id: 'gym-1', branch_id: 'br-2', member_id: 'mem-3', member_code: 'GYM003', member_name: 'Diya Nair', plan_name: 'Basic', plan_type: 'monthly', start_date: '2026-10-01', end_date: '2026-10-31', price_paid: 999, auto_renew: false, status: 'expired' }
  ],
  coupons: [{ code: 'FIT20', discount_pct: 20, active: true }, { code: 'NEWYEAR15', discount_pct: 15, active: true }],
  attendance: [
    { id: 'att-1', gym_id: 'gym-1', branch_id: 'br-1', subject_type: 'member', subject_id: 'mem-1', name: 'Arun Kumar', code: 'GYM001', method: 'qr', date: new Date().toISOString().slice(0, 10), check_in: '06:42 AM', check_out: '07:55 AM', status: 'checked_out', hour: 6 },
    { id: 'att-2', gym_id: 'gym-1', branch_id: 'br-1', subject_type: 'member', subject_id: 'mem-2', name: 'Priya S', code: 'GYM002', method: 'member_code', date: new Date().toISOString().slice(0, 10), check_in: '07:15 AM', check_out: null, status: 'checked_in', hour: 7 },
    { id: 'att-3', gym_id: 'gym-1', branch_id: 'br-1', subject_type: 'trainer', subject_id: 'tr-1', name: 'Vikram Raj', code: 'EMP-001', method: 'biometric', date: new Date().toISOString().slice(0, 10), check_in: '05:55 AM', check_out: null, status: 'checked_in', hour: 5 }
  ],
  leads: [
    { id: 'ld-1', gym_id: 'gym-1', branch_id: 'br-1', full_name: 'Karthik M', phone: '9000000003', email: 'karthik@example.com', source: 'social_media', stage: 'new', assigned_to: 'Santhosh R', interested_plan: 'Pro', followup_date: '2026-12-06', notes: 'Asked about evening HIIT slots' },
    { id: 'ld-2', gym_id: 'gym-1', branch_id: 'br-1', full_name: 'Nivetha R', phone: '9000000098', email: 'nivetha@example.com', source: 'whatsapp', stage: 'trial_booked', assigned_to: 'Meera Krishnan', interested_plan: 'Premium', followup_date: '2026-12-06', notes: 'Booked 7-day trial' }
  ],
  workout_plans: [
    { id: 'wp-1', gym_id: 'gym-1', member_id: 'mem-1', trainer_id: 'tr-1', title: 'Hypertrophy Upper/Lower Split', goal: 'muscle_gain', level: 'intermediate', items: [
      { day: 'MON', exercise: 'Barbell Squats', sets: 4, reps: '8-10', rest: 90, weight: 80, motion_key: 'squats' },
      { day: 'TUE', exercise: 'Bench Press', sets: 4, reps: '8-10', rest: 90, weight: 65, motion_key: 'bench' },
      { day: 'THU', exercise: 'Deadlifts', sets: 4, reps: '5-6', rest: 120, weight: 100, motion_key: 'deadlifts' },
      { day: 'FRI', exercise: 'Pull-ups', sets: 3, reps: '8-10', rest: 75, weight: 0, motion_key: 'pullups' }
    ]}
  ],
  workout_logs: [{ id: 'wl-1', gym_id: 'gym-1', member_id: 'mem-1', exercise: 'Barbell Squats', sets: 4, reps: 10, weight_kg: 82.5, is_pr: true, date: '2026-12-04' }],
  diet_plans: [
    { id: 'dp-1', gym_id: 'gym-1', member_id: 'mem-1', trainer_id: 'tr-1', title: 'High-Protein South Indian Recomp', preference: 'south_indian', calories: 2350, protein_g: 145, carbs_g: 260, fat_g: 68, water_l: 3.5, allergies: 'None', meals: [
      { slot: 'Breakfast', food: '3 Idlis + Sambar + 2 Boiled Eggs / Paneer Bhurji', cal: 520, p: 28, c: 68, f: 14 },
      { slot: 'Lunch', food: 'Brown Rice + Grilled Chicken/Soya Curry + Keerai Poriyal + Curd', cal: 760, p: 48, c: 88, f: 20 },
      { slot: 'Snack', food: 'Whey Shake + Roasted Sundal (Chickpeas)', cal: 380, p: 32, c: 38, f: 8 },
      { slot: 'Dinner', food: '2 Ragi Dosa / Chapati + Fish/Tofu + Vegetable Soup', cal: 690, p: 37, c: 66, f: 26 }
    ]}
  ],
  assessments: [
    { id: 'as-1', gym_id: 'gym-1', member_id: 'mem-1', date: '2026-10-05', height_cm: 174, weight_kg: 76.2, body_fat: 20.5, chest: 99, waist: 86, hip: 97, arm: 34.5 },
    { id: 'as-2', gym_id: 'gym-1', member_id: 'mem-1', date: '2026-11-05', height_cm: 174, weight_kg: 74.4, body_fat: 18.4, chest: 100, waist: 83, hip: 96, arm: 35.2 },
    { id: 'as-3', gym_id: 'gym-1', member_id: 'mem-1', date: '2026-12-05', height_cm: 174, weight_kg: 73.1, body_fat: 16.9, chest: 101, waist: 80.5, hip: 95, arm: 35.8 }
  ],
  products: [
    { id: 'pr-1', gym_id: 'gym-1', branch_id: 'br-1', sku: 'FD-BAR-01', barcode: '890100000101', name: 'Protein Bar (Dark Choco 20g)', category: 'Food', price: 120, cost: 75, gst: 12, stock: 30, min_stock: 10, batch: 'B-26A', expiry: '2027-06-01', variant: '60g Single' },
    { id: 'pr-2', gym_id: 'gym-1', branch_id: 'br-1', sku: 'FD-WHEY-02', barcode: '890100000102', name: 'Whey Protein Isolate 1kg', category: 'Food', price: 2699, cost: 1950, gst: 18, stock: 4, min_stock: 6, batch: 'B-26B', expiry: '2027-09-15', variant: 'Chocolate 1kg' },
    { id: 'pr-3', gym_id: 'gym-1', branch_id: 'br-1', sku: 'EQ-BAND-01', barcode: '890100000201', name: 'Resistance Band Pro Set', category: 'Equipment', price: 450, cost: 260, gst: 18, stock: 12, min_stock: 5, batch: 'EQ-01', expiry: '', variant: 'Heavy 5-Pack' },
    { id: 'pr-4', gym_id: 'gym-1', branch_id: 'br-1', sku: 'EQ-BELT-02', barcode: '890100000202', name: 'Leather Lifting Belt', category: 'Equipment', price: 1450, cost: 880, gst: 18, stock: 8, min_stock: 3, batch: 'EQ-02', expiry: '', variant: 'Medium' }
  ],
  suppliers: [
    { id: 'sup-1', gym_id: 'gym-1', name: 'NutriCore India Pvt Ltd', contact: 'Dinesh K', phone: '9840099111', email: 'orders@nutricore.example', gstin: '33AAACN1234F1Z9', terms: 'Net 30' },
    { id: 'sup-2', gym_id: 'gym-1', name: 'ProIron Barbell Works', contact: 'Ramesh S', phone: '9840099222', email: 'sales@proiron.example', gstin: '29AAACP5678L1Z4', terms: 'Advance 50%' }
  ],
  purchase_orders: [{ id: 'po-1', gym_id: 'gym-1', po_number: 'PO-2026-014', supplier: 'NutriCore India Pvt Ltd', total: 24500, paid: 24500, status: 'received', date: '2026-11-28' }],
  orders: [{ id: 'ord-1', gym_id: 'gym-1', branch_id: 'br-1', order_number: 'ORD-20261204-A1', customer: 'Arun Kumar', email: 'arun@example.com', channel: 'pos', fulfillment: 'pickup', subtotal: 240, gst: 28.8, total: 268.8, payment_method: 'upi', payment_status: 'paid', order_status: 'delivered', date: '2026-12-04', items: [{ product_id: 'pr-1', name: 'Protein Bar (Dark Choco 20g)', qty: 2, price: 120 }] }],
  services: [
    { id: 'srv-1', gym_id: 'gym-1', branch_id: 'br-1', name: 'Steam Bath', category: 'Recovery', price: 300, duration: 20, capacity: 4, staff: 'Santhosh R', addon: true, status: 'active' },
    { id: 'srv-2', gym_id: 'gym-1', branch_id: 'br-1', name: 'Sauna', category: 'Recovery', price: 350, duration: 25, capacity: 4, staff: 'Santhosh R', addon: true, status: 'active' },
    { id: 'srv-3', gym_id: 'gym-1', branch_id: 'br-1', name: 'Swimming Pool', category: 'Aquatics', price: 400, duration: 60, capacity: 16, staff: 'Meera Krishnan', addon: true, status: 'active' },
    { id: 'srv-4', gym_id: 'gym-1', branch_id: 'br-1', name: 'Sports Massage', category: 'Recovery', price: 1200, duration: 45, capacity: 2, staff: 'Meera Krishnan', addon: false, status: 'active' },
    { id: 'srv-5', gym_id: 'gym-1', branch_id: 'br-1', name: 'Yoga', category: 'Group Class', price: 250, duration: 60, capacity: 20, staff: 'Meera Krishnan', addon: true, status: 'active' },
    { id: 'srv-6', gym_id: 'gym-1', branch_id: 'br-1', name: 'Zumba', category: 'Group Class', price: 250, duration: 50, capacity: 25, staff: 'Meera Krishnan', addon: true, status: 'active' },
    { id: 'srv-7', gym_id: 'gym-1', branch_id: 'br-1', name: 'CrossFit', category: 'Functional', price: 450, duration: 60, capacity: 15, staff: 'Vikram Raj', addon: true, status: 'active' },
    { id: 'srv-8', gym_id: 'gym-1', branch_id: 'br-1', name: 'Personal Training', category: 'Coaching', price: 800, duration: 60, capacity: 1, staff: 'Vikram Raj', addon: false, status: 'active' },
    { id: 'srv-9', gym_id: 'gym-1', branch_id: 'br-1', name: 'Physiotherapy', category: 'Clinical Rehab', price: 950, duration: 45, capacity: 2, staff: 'Meera Krishnan', addon: false, status: 'active' },
    { id: 'srv-10', gym_id: 'gym-1', branch_id: 'br-1', name: 'Group Fitness Class', category: 'Group Class', price: 200, duration: 50, capacity: 24, staff: 'Vikram Raj', addon: true, status: 'active' },
    { id: 'srv-11', gym_id: 'gym-1', branch_id: 'br-1', name: 'Locker Rental', category: 'Facility', price: 250, duration: 43200, capacity: 50, staff: 'Santhosh R', addon: true, status: 'active' }
  ],
  bookings: [
    { id: 'bk-1', gym_id: 'gym-1', branch_id: 'br-1', service_id: 'srv-1', service_name: 'Steam Bath', customer_name: 'Arun Kumar', customer_email: 'arun@example.com', date: new Date().toISOString().slice(0, 10), slot_time: '07:30', amount: 300, payment_status: 'paid', status: 'confirmed' },
    { id: 'bk-2', gym_id: 'gym-1', branch_id: 'br-1', service_id: 'srv-5', service_name: 'Yoga', customer_name: 'Priya S', customer_email: 'priya@example.com', date: new Date().toISOString().slice(0, 10), slot_time: '18:00', amount: 250, payment_status: 'paid', status: 'confirmed' }
  ],
  equipment: [
    { id: 'eq-1', gym_id: 'gym-1', branch_id: 'br-1', name: 'Commercial Treadmill X9', category: 'Cardio', serial: 'TM-X9-001', purchase_date: '2025-03-10', cost: 145000, warranty_expiry: '2027-03-10', amc_vendor: 'FitTech Service', condition: 'good', next_service: '2026-12-15', downtime_hrs: 2 },
    { id: 'eq-2', gym_id: 'gym-1', branch_id: 'br-1', name: 'Olympic Squat Rack #2', category: 'Strength', serial: 'SR-200-02', purchase_date: '2025-01-18', cost: 68000, warranty_expiry: '2028-01-18', amc_vendor: 'ProIron Barbell Works', condition: 'excellent', next_service: '2027-01-20', downtime_hrs: 0 }
  ],
  lockers: [
    { id: 'lk-1', gym_id: 'gym-1', branch_id: 'br-1', number: 'L-101', rate: 250, status: 'occupied', member_name: 'Arun Kumar', expires_on: '2026-12-20' },
    { id: 'lk-2', gym_id: 'gym-1', branch_id: 'br-1', number: 'L-102', rate: 250, status: 'available', member_name: '', expires_on: '' },
    { id: 'lk-3', gym_id: 'gym-1', branch_id: 'br-1', number: 'L-103', rate: 250, status: 'maintenance', member_name: '', expires_on: '' }
  ],
  invoices: [
    { id: 'inv-1', gym_id: 'gym-1', branch_id: 'br-1', number: 'INV-2026-001', customer: 'Arun Kumar', email: 'arun@example.com', type: 'membership', taxable: 1270.34, gst: 18, total: 1499, paid: 1499, status: 'paid', date: '2026-11-20' },
    { id: 'inv-2', gym_id: 'gym-1', branch_id: 'br-1', number: 'INV-2026-002', customer: 'Priya S', email: 'priya@example.com', type: 'membership', taxable: 1694.07, gst: 18, total: 1999, paid: 1000, status: 'partial', date: '2026-11-10' }
  ],
  income: [
    { id: 'inc-1', gym_id: 'gym-1', branch_id: 'br-1', category: 'membership', description: 'Arun Kumar - Pro Plan', amount: 1499, mode: 'razorpay', date: '2026-12-01' },
    { id: 'inc-2', gym_id: 'gym-1', branch_id: 'br-1', category: 'personal_training', description: 'PT 10-Session Pack', amount: 7200, mode: 'upi', date: '2026-12-02' },
    { id: 'inc-3', gym_id: 'gym-1', branch_id: 'br-1', category: 'product_sales', description: 'Supplement & Gear POS', amount: 4280, mode: 'cash', date: '2026-12-04' },
    { id: 'inc-4', gym_id: 'gym-1', branch_id: 'br-1', category: 'steam_bath', description: 'Steam & Sauna Add-ons', amount: 1950, mode: 'upi', date: '2026-12-05' }
  ],
  expenses: [
    { id: 'exp-1', gym_id: 'gym-1', branch_id: 'br-1', category: 'rent', description: 'Anna Nagar Facility Rent', amount: 45000, mode: 'bank', date: '2026-12-01' },
    { id: 'exp-2', gym_id: 'gym-1', branch_id: 'br-1', category: 'electricity', description: 'TNEB Monthly Power Bill', amount: 8400, mode: 'bank', date: '2026-12-03' },
    { id: 'exp-3', gym_id: 'gym-1', branch_id: 'br-1', category: 'cleaning', description: 'Sanitation & Supplies', amount: 2200, mode: 'cash', date: '2026-12-04' }
  ],
  payroll: [
    { id: 'pay-1', gym_id: 'gym-1', staff_id: 'st-1', staff_name: 'Vikram Raj', month: '2026-12', base: 38000, overtime_hrs: 4, overtime_pay: 1400, commission: 4800, incentive: 1000, advance: 0, status: 'approved' },
    { id: 'pay-2', gym_id: 'gym-1', staff_id: 'st-2', staff_name: 'Meera Krishnan', month: '2026-12', base: 32000, overtime_hrs: 2, overtime_pay: 600, commission: 3100, incentive: 500, advance: 1000, status: 'draft' }
  ],
  tickets: [
    { id: 'tk-1', gym_id: 'gym-1', customer: 'Arun Kumar', category: 'equipment', priority: 'medium', subject: 'Cable crossover pulley squeak on Bay 2', status: 'in_progress', assigned_to: 'Vikram Raj', date: '2026-12-04', notes: 'Lubrication scheduled' },
    { id: 'tk-2', gym_id: null, customer: 'GYM 360 Flagship Arena', category: 'saas_support', priority: 'low', subject: 'Requesting WhatsApp template approval guide', status: 'open', assigned_to: 'Platform Ops', date: '2026-12-05', notes: '' }
  ],
  notifications: [
    { id: 'nt-1', gym_id: 'gym-1', channel: 'in_app', title: 'Low Stock Alert', message: 'Whey Protein Isolate 1kg is below minimum threshold (4 left).', status: 'delivered', date: '2026-12-05' },
    { id: 'nt-2', gym_id: 'gym-1', channel: 'whatsapp', title: 'Membership Expiry Reminder', message: 'Priya S (GYM002) membership expires in 5 days.', status: 'queued', date: '2026-12-05' }
  ],
  audit_logs: [
    { id: 'al-1', gym_id: 'gym-1', actor: 'gym_admin@gym360.example', action: 'SERVICE_CREATED', entity: 'services', detail: 'Added Steam Bath & Locker Rental', time: '2026-12-05 10:15' },
    { id: 'al-2', gym_id: null, actor: 'super_admin@gym360.example', action: 'TENANT_APPROVED', entity: 'gyms', detail: 'Approved IronPulse Fitness Club trial', time: '2026-12-05 11:02' }
  ]
};

export function readSandbox() { try { const raw = sessionStorage.getItem(SANDBOX_KEY) || localStorage.getItem(SANDBOX_KEY); if (raw) return JSON.parse(raw); } catch {} return structuredClone(INITIAL_SANDBOX); }
export function writeSandbox(db) { try { const serialized = JSON.stringify(db); sessionStorage.setItem(SANDBOX_KEY, serialized); localStorage.setItem(SANDBOX_KEY, serialized); } catch {} }
export function resetSandbox() { try { sessionStorage.removeItem(SANDBOX_KEY); localStorage.removeItem(SANDBOX_KEY); } catch {} return structuredClone(INITIAL_SANDBOX); }
export function getSandboxSession() { try { const raw = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY); return raw ? JSON.parse(raw) : null; } catch { return null; } }
export function setSandboxSession(roleCode, overrides = {}) {
  const presets = {
    super_admin: { id: 'u-sa', name: 'SaaS Owner', email: 'super_admin@gym360.example', role: 'super_admin', gym_id: null, branch_id: null },
    gym_admin: { id: 'u-ga', name: 'Raghav Menon', email: 'owner@gym360.example', role: 'gym_admin', gym_id: 'gym-1', branch_id: null },
    branch_manager: { id: 'u-bm', name: 'Karthik Branch Mgr', email: 'ann@gym360.example', role: 'branch_manager', gym_id: 'gym-1', branch_id: 'br-1' },
    trainer: { id: 'u-tr', name: 'Vikram Raj', email: 'vikram@gym360.example', role: 'trainer', trainer_id: 'tr-1', gym_id: 'gym-1', branch_id: 'br-1' },
    receptionist: { id: 'u-rc', name: 'Santhosh R', email: 'desk@gym360.example', role: 'receptionist', gym_id: 'gym-1', branch_id: 'br-1' },
    accountant: { id: 'u-ac', name: 'Lakshmi Finance', email: 'accounts@gym360.example', role: 'accountant', gym_id: 'gym-1', branch_id: null },
    inventory_manager: { id: 'u-im', name: 'Bala Stock', email: 'inventory@gym360.example', role: 'inventory_manager', gym_id: 'gym-1', branch_id: 'br-1' },
    staff: { id: 'u-st', name: 'Floor Staff', email: 'staff@gym360.example', role: 'staff', staff_id: 'st-3', gym_id: 'gym-1', branch_id: 'br-1' },
    member: { id: 'u-mem', name: 'Arun Kumar', email: 'arun@example.com', role: 'member', member_id: 'mem-1', gym_id: 'gym-1', branch_id: 'br-1' }
  };
  const session = { ...(presets[roleCode] || presets.member), ...overrides, sandbox: true };
  try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(session)); localStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch {}
  return session;
}
export function clearSandboxSession() { try { sessionStorage.removeItem(SESSION_KEY); localStorage.removeItem(SESSION_KEY); } catch {} }
export async function getActiveSession() {
  const sb = await getSupabase();
  if (sb) {
    const { data: { user } } = await sb.auth.getUser(); if (!user) return null;
    const { data: roleRow } = await sb.from('user_roles').select('gym_id, branch_id, roles(code)').eq('user_id', user.id).eq('is_active', true).limit(1).maybeSingle();
    const { data: prof } = await sb.from('profiles').select('full_name, phone').eq('id', user.id).maybeSingle();
    return { id: user.id, email: user.email, name: prof?.full_name || user.user_metadata?.full_name || user.email.split('@')[0], role: roleRow?.roles?.code || 'member', gym_id: roleRow?.gym_id || null, branch_id: roleRow?.branch_id || null, sandbox: false };
  }
  return getSandboxSession();
}
