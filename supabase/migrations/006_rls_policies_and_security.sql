-- ============================================================================
-- GYM 360 Migration 006: Row Level Security (RLS) & Tenant/Role Isolation
-- ============================================================================

-- Helper security-definer functions for RLS (never trust client-submitted role headers)
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    JOIN public.roles r ON r.id = ur.role_id
    WHERE ur.user_id = auth.uid() AND r.code = 'super_admin' AND ur.is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.has_gym_role(target_gym_id UUID, allowed_roles TEXT[])
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_super_admin() OR EXISTS (
    SELECT 1 FROM public.user_roles ur
    JOIN public.roles r ON r.id = ur.role_id
    WHERE ur.user_id = auth.uid()
      AND ur.gym_id = target_gym_id
      AND ur.is_active = TRUE
      AND r.code = ANY(allowed_roles)
  );
$$;

CREATE OR REPLACE FUNCTION public.is_gym_staff(target_gym_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_gym_role(target_gym_id, ARRAY[
    'gym_admin','branch_manager','trainer','receptionist','accountant','inventory_manager','staff'
  ]);
$$;

CREATE OR REPLACE FUNCTION public.current_member_id(target_gym_id UUID)
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT m.id FROM public.members m
  WHERE m.gym_id = target_gym_id AND m.user_id = auth.uid()
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_trainer_id(target_gym_id UUID)
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT t.id FROM public.trainers t
  WHERE t.gym_id = target_gym_id AND t.user_id = auth.uid()
  LIMIT 1;
$$;

-- Enable RLS across all tables
DO $$
DECLARE tbl TEXT;
BEGIN
  FOR tbl IN
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
  END LOOP;
END $$;

-- Public read catalogs (safe storefront discovery for active gyms)
CREATE POLICY "Public read active subscription plans" ON public.subscription_plans FOR SELECT USING (is_active = TRUE OR public.is_super_admin());
CREATE POLICY "Super admin manage subscription plans" ON public.subscription_plans FOR ALL USING (public.is_super_admin());

CREATE POLICY "Public read active gyms basic" ON public.gyms FOR SELECT USING (status IN ('active','trial') OR public.is_super_admin() OR owner_user_id = auth.uid());
CREATE POLICY "Super admin manage gyms" ON public.gyms FOR ALL USING (public.is_super_admin());
CREATE POLICY "Gym owner update own gym" ON public.gyms FOR UPDATE USING (owner_user_id = auth.uid());

CREATE POLICY "Public read active branches" ON public.branches FOR SELECT USING (is_active = TRUE OR public.is_gym_staff(gym_id));
CREATE POLICY "Gym admin manage branches" ON public.branches FOR ALL USING (public.has_gym_role(gym_id, ARRAY['gym_admin','branch_manager']));

CREATE POLICY "Public read active membership plans" ON public.membership_plans FOR SELECT USING (is_active = TRUE OR public.is_gym_staff(gym_id));
CREATE POLICY "Gym admin manage membership plans" ON public.membership_plans FOR ALL USING (public.has_gym_role(gym_id, ARRAY['gym_admin','branch_manager']));

CREATE POLICY "Public read active services" ON public.services FOR SELECT USING (status = 'active' OR public.is_gym_staff(gym_id));
CREATE POLICY "Gym admin manage services" ON public.services FOR ALL USING (public.has_gym_role(gym_id, ARRAY['gym_admin','branch_manager']));

CREATE POLICY "Public read active products" ON public.products FOR SELECT USING (is_active = TRUE OR public.is_gym_staff(gym_id));
CREATE POLICY "Inventory admin manage products" ON public.products FOR ALL USING (public.has_gym_role(gym_id, ARRAY['gym_admin','branch_manager','inventory_manager']));

CREATE POLICY "Public read active trainers" ON public.trainers FOR SELECT USING (is_active = TRUE OR public.is_gym_staff(gym_id));
CREATE POLICY "Gym admin manage trainers" ON public.trainers FOR ALL USING (public.has_gym_role(gym_id, ARRAY['gym_admin','branch_manager']));

CREATE POLICY "Read exercises library" ON public.exercises FOR SELECT USING (gym_id IS NULL OR public.is_gym_staff(gym_id) OR EXISTS (SELECT 1 FROM public.members m WHERE m.gym_id = exercises.gym_id AND m.user_id = auth.uid()));
CREATE POLICY "Trainers manage gym exercises" ON public.exercises FOR ALL USING (gym_id IS NOT NULL AND public.has_gym_role(gym_id, ARRAY['gym_admin','branch_manager','trainer']));

-- Profiles & Roles
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT USING (id = auth.uid() OR public.is_super_admin());
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE USING (id = auth.uid());
CREATE POLICY "Users insert own profile" ON public.profiles FOR INSERT WITH CHECK (id = auth.uid());

CREATE POLICY "Read roles" ON public.roles FOR SELECT USING (TRUE);
CREATE POLICY "Read permissions" ON public.permissions FOR SELECT USING (TRUE);
CREATE POLICY "Users read own roles" ON public.user_roles FOR SELECT USING (user_id = auth.uid() OR public.is_super_admin() OR public.has_gym_role(gym_id, ARRAY['gym_admin']));
CREATE POLICY "Admins manage user roles" ON public.user_roles FOR ALL USING (public.is_super_admin() OR public.has_gym_role(gym_id, ARRAY['gym_admin']));

-- Strict Member Isolation: Staff/Admin within same gym, Trainers ONLY assigned members, Members ONLY self
CREATE POLICY "Members tenant & role isolation" ON public.members FOR SELECT USING (
  public.has_gym_role(gym_id, ARRAY['gym_admin','branch_manager','receptionist','accountant'])
  OR (public.has_gym_role(gym_id, ARRAY['trainer']) AND assigned_trainer_id = public.current_trainer_id(gym_id))
  OR user_id = auth.uid()
);
CREATE POLICY "Staff write members" ON public.members FOR INSERT WITH CHECK (
  public.has_gym_role(gym_id, ARRAY['gym_admin','branch_manager','receptionist']) OR user_id = auth.uid()
);
CREATE POLICY "Staff update members" ON public.members FOR UPDATE USING (
  public.has_gym_role(gym_id, ARRAY['gym_admin','branch_manager','receptionist']) OR user_id = auth.uid()
);

-- Private Health/Body Assessments & Progress Photos
CREATE POLICY "Body assessments strict privacy" ON public.body_assessments FOR SELECT USING (
  public.has_gym_role(gym_id, ARRAY['gym_admin','branch_manager'])
  OR member_id = public.current_member_id(gym_id)
  OR (public.has_gym_role(gym_id, ARRAY['trainer']) AND EXISTS (
    SELECT 1 FROM public.members m WHERE m.id = body_assessments.member_id AND m.assigned_trainer_id = public.current_trainer_id(gym_id)
  ))
);
CREATE POLICY "Trainers & admins manage assessments" ON public.body_assessments FOR ALL USING (
  public.has_gym_role(gym_id, ARRAY['gym_admin','branch_manager','trainer'])
);

CREATE POLICY "Progress photos strict privacy" ON public.progress_photos FOR SELECT USING (
  member_id = public.current_member_id(gym_id)
  OR (public.has_gym_role(gym_id, ARRAY['trainer']) AND EXISTS (
    SELECT 1 FROM public.members m WHERE m.id = progress_photos.member_id AND m.assigned_trainer_id = public.current_trainer_id(gym_id)
  ))
);
CREATE POLICY "Members & assigned trainers manage progress photos" ON public.progress_photos FOR ALL USING (
  member_id = public.current_member_id(gym_id) OR public.has_gym_role(gym_id, ARRAY['trainer'])
);

-- Generic tenant-scoped policies for operational tables
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'subscriptions','gym_users','staff','memberships','membership_freezes',
    'attendance','leads','lead_followups','workout_plans','workout_plan_items',
    'workout_logs','diet_plans','diet_plan_items','nutrition_logs','fitness_goals',
    'product_categories','product_variants','inventory','stock_transactions',
    'suppliers','purchase_orders','purchase_order_items','orders','order_items',
    'service_packages','service_slots','bookings','equipment','maintenance_records',
    'lockers','locker_allocations','invoices','invoice_items','payments','refunds',
    'income','expenses','payroll','commissions','referrals','loyalty_transactions',
    'notification_templates','notifications','ai_usage','ai_history','audit_logs','settings'
  ]
  LOOP
    EXECUTE format(
      'CREATE POLICY "Tenant isolation read %1$s" ON public.%1$s FOR SELECT USING (
        public.is_super_admin()
        OR (gym_id IS NOT NULL AND public.is_gym_staff(gym_id))
        OR (gym_id IS NOT NULL AND EXISTS (
          SELECT 1 FROM public.members m WHERE m.gym_id = %1$s.gym_id AND m.user_id = auth.uid()
        ))
      );', t
    );
    EXECUTE format(
      'CREATE POLICY "Tenant staff write %1$s" ON public.%1$s FOR ALL USING (
        public.is_super_admin() OR (gym_id IS NOT NULL AND public.has_gym_role(gym_id, ARRAY[''gym_admin'',''branch_manager'',''receptionist'',''accountant'',''inventory_manager'',''trainer'']))
      );', t
    );
  END LOOP;
END $$;

-- Support tickets: creator or assigned gym staff or super admin
CREATE POLICY "Read own or gym tickets" ON public.support_tickets FOR SELECT USING (
  created_by_user_id = auth.uid() OR public.is_super_admin() OR (gym_id IS NOT NULL AND public.is_gym_staff(gym_id))
);
CREATE POLICY "Create & update tickets" ON public.support_tickets FOR ALL USING (
  created_by_user_id = auth.uid() OR public.is_super_admin() OR (gym_id IS NOT NULL AND public.is_gym_staff(gym_id))
);
CREATE POLICY "Ticket messages access" ON public.ticket_messages FOR ALL USING (
  EXISTS (
    SELECT 1 FROM public.support_tickets st WHERE st.id = ticket_messages.ticket_id
      AND (st.created_by_user_id = auth.uid() OR public.is_super_admin() OR (st.gym_id IS NOT NULL AND public.is_gym_staff(st.gym_id)))
      AND (is_internal_note = FALSE OR public.is_super_admin() OR (st.gym_id IS NOT NULL AND public.is_gym_staff(st.gym_id)))
  )
);
