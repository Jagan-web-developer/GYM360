-- ============================================================================
-- GYM 360 Migration 002: Staff, Trainers, Members, Memberships, Attendance, CRM
-- ============================================================================

-- 1. Staff
CREATE TABLE IF NOT EXISTS public.staff (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id UUID NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  employee_code TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  department TEXT,
  phone TEXT,
  email TEXT,
  shift_name TEXT DEFAULT 'Morning (6AM-2PM)',
  base_salary NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (base_salary >= 0),
  overtime_rate NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (overtime_rate >= 0),
  leave_balance INTEGER NOT NULL DEFAULT 12,
  documents JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','on_leave','inactive')),
  joined_on DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (gym_id, employee_code)
);

-- 2. Trainers
CREATE TABLE IF NOT EXISTS public.trainers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id UUID NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  staff_id UUID REFERENCES public.staff(id) ON DELETE SET NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  specialization TEXT NOT NULL,
  experience_years INTEGER NOT NULL DEFAULT 1 CHECK (experience_years >= 0),
  bio TEXT,
  photo_url TEXT,
  commission_pct NUMERIC(5,2) NOT NULL DEFAULT 20.00 CHECK (commission_pct BETWEEN 0 AND 100),
  rating_avg NUMERIC(3,2) NOT NULL DEFAULT 4.80 CHECK (rating_avg BETWEEN 0 AND 5),
  availability JSONB NOT NULL DEFAULT '{"mon":"06:00-20:00","tue":"06:00-20:00","wed":"06:00-20:00","thu":"06:00-20:00","fri":"06:00-20:00","sat":"07:00-14:00"}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Members
CREATE TABLE IF NOT EXISTS public.members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id UUID NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  member_code TEXT NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT NOT NULL,
  gender TEXT CHECK (gender IN ('male','female','other','prefer_not_to_say')),
  dob DATE,
  photo_url TEXT,
  emergency_contact_name TEXT,
  emergency_contact_phone TEXT,
  assigned_trainer_id UUID REFERENCES public.trainers(id) ON DELETE SET NULL,
  family_group_id UUID,
  fitness_goal TEXT,
  health_notes TEXT,
  health_consent_given BOOLEAN NOT NULL DEFAULT FALSE,
  health_consent_at TIMESTAMPTZ,
  documents JSONB NOT NULL DEFAULT '[]'::jsonb,
  referral_code TEXT UNIQUE,
  referred_by_member_id UUID REFERENCES public.members(id) ON DELETE SET NULL,
  loyalty_points INTEGER NOT NULL DEFAULT 0 CHECK (loyalty_points >= 0),
  qr_token TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(16), 'hex'),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','frozen','expired','inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (gym_id, member_code)
);

-- 4. Membership Plans
CREATE TABLE IF NOT EXISTS public.membership_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id UUID NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  plan_type TEXT NOT NULL CHECK (plan_type IN (
    'daily','weekly','monthly','quarterly','half_yearly','annual',
    'family','couple','student','corporate','personal_training','trial','custom'
  )),
  duration_days INTEGER NOT NULL CHECK (duration_days > 0),
  price NUMERIC(12,2) NOT NULL CHECK (price >= 0),
  annual_discount_pct NUMERIC(5,2) NOT NULL DEFAULT 20.00 CHECK (annual_discount_pct BETWEEN 0 AND 90),
  gst_pct NUMERIC(5,2) NOT NULL DEFAULT 18.00 CHECK (gst_pct BETWEEN 0 AND 28),
  benefits JSONB NOT NULL DEFAULT '[]'::jsonb,
  branch_restricted BOOLEAN NOT NULL DEFAULT FALSE,
  max_family_members INTEGER NOT NULL DEFAULT 1 CHECK (max_family_members >= 1),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Memberships (Active/Historical Subscriptions for Members)
CREATE TABLE IF NOT EXISTS public.memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id UUID NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  plan_id UUID REFERENCES public.membership_plans(id) ON DELETE SET NULL,
  plan_name TEXT NOT NULL,
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE NOT NULL,
  price_paid NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (price_paid >= 0),
  discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  coupon_code TEXT,
  auto_renew_authorized BOOLEAN NOT NULL DEFAULT FALSE,
  auto_renew_authorized_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','frozen','expired','cancelled','upgraded')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Membership Freezes
CREATE TABLE IF NOT EXISTS public.membership_freezes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id UUID NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  membership_id UUID NOT NULL REFERENCES public.memberships(id) ON DELETE CASCADE,
  freeze_start DATE NOT NULL,
  freeze_end DATE,
  reason TEXT,
  resumed_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Attendance (Members, Trainers, Staff + Biometric Hook)
CREATE TABLE IF NOT EXISTS public.attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id UUID NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  subject_type TEXT NOT NULL CHECK (subject_type IN ('member','trainer','staff')),
  member_id UUID REFERENCES public.members(id) ON DELETE CASCADE,
  staff_id UUID REFERENCES public.staff(id) ON DELETE CASCADE,
  trainer_id UUID REFERENCES public.trainers(id) ON DELETE CASCADE,
  method TEXT NOT NULL CHECK (method IN ('manual','qr','member_code','phone','biometric')),
  biometric_device_id TEXT,
  attendance_date DATE NOT NULL DEFAULT CURRENT_DATE,
  check_in_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  check_out_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'checked_in' CHECK (status IN ('checked_in','checked_out','denied')),
  denial_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. CRM Leads & Followups
CREATE TABLE IF NOT EXISTS public.leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id UUID NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  source TEXT NOT NULL CHECK (source IN ('website','walk_in','phone','social_media','whatsapp','trial','referral')),
  stage TEXT NOT NULL DEFAULT 'new' CHECK (stage IN ('new','contacted','follow_up','trial_booked','interested','converted','lost')),
  assigned_to UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  interested_plan TEXT,
  next_followup_at TIMESTAMPTZ,
  notes TEXT,
  converted_member_id UUID REFERENCES public.members(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.lead_followups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id UUID NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  followup_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  channel TEXT NOT NULL CHECK (channel IN ('call','whatsapp','email','in_person')),
  summary TEXT NOT NULL,
  next_action_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_staff_gym ON public.staff(gym_id, branch_id);
CREATE INDEX IF NOT EXISTS idx_trainers_gym ON public.trainers(gym_id, branch_id);
CREATE INDEX IF NOT EXISTS idx_members_gym_status ON public.members(gym_id, status);
CREATE INDEX IF NOT EXISTS idx_members_trainer ON public.members(assigned_trainer_id);
CREATE INDEX IF NOT EXISTS idx_memberships_member_status ON public.memberships(member_id, status, end_date);
CREATE INDEX IF NOT EXISTS idx_attendance_gym_date ON public.attendance(gym_id, attendance_date);
CREATE INDEX IF NOT EXISTS idx_leads_gym_stage ON public.leads(gym_id, stage);

CREATE TRIGGER trg_staff_updated BEFORE UPDATE ON public.staff FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_trainers_updated BEFORE UPDATE ON public.trainers FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_members_updated BEFORE UPDATE ON public.members FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_membership_plans_updated BEFORE UPDATE ON public.membership_plans FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_memberships_updated BEFORE UPDATE ON public.memberships FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_leads_updated BEFORE UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
