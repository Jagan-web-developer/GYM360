-- Public website submissions go through validated, atomic functions rather
-- than opening anonymous access to members, leads, or booking records.
CREATE OR REPLACE FUNCTION public.submit_website_request(
  p_gym_id UUID, p_branch_id UUID, p_kind TEXT, p_name TEXT,
  p_email TEXT, p_phone TEXT, p_goal TEXT, p_message TEXT, p_consent BOOLEAN
)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_name TEXT := btrim(coalesce(p_name, ''));
  v_email TEXT := lower(btrim(coalesce(p_email, '')));
  v_phone TEXT := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_message TEXT := btrim(coalesce(p_message, ''));
  v_id UUID := gen_random_uuid();
BEGIN
  IF p_kind IS NULL OR p_kind NOT IN ('registration', 'enquiry') THEN
    RAISE EXCEPTION 'Invalid request';
  END IF;
  -- Serializes duplicate checks for website registrations within this gym.
  PERFORM 1 FROM public.gyms WHERE id = p_gym_id AND status IN ('active', 'trial') FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Gym is not accepting registrations'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.branches WHERE id = p_branch_id AND gym_id = p_gym_id AND is_active) THEN
    RAISE EXCEPTION 'Invalid gym branch';
  END IF;
  IF length(v_name) > 120 OR length(v_email) > 254 OR length(coalesce(p_goal, '')) > 200 OR length(v_message) > 2000 THEN
    RAISE EXCEPTION 'Please shorten your input';
  END IF;
  IF (p_kind = 'registration' OR v_phone <> '') AND v_phone !~ '^[0-9]{10,15}$' THEN
    RAISE EXCEPTION 'Enter a valid phone number (10-15 digits)';
  END IF;
  IF p_kind = 'registration' THEN
    IF v_name = '' OR v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' OR p_consent IS DISTINCT FROM TRUE THEN
      RAISE EXCEPTION 'Enter your name, valid email, and accept the consent checkbox';
    END IF;
    IF EXISTS (SELECT 1 FROM public.members WHERE gym_id = p_gym_id AND
      (lower(btrim(email)) = v_email OR regexp_replace(phone, '[^0-9]', '', 'g') = v_phone)) THEN
      RAISE EXCEPTION 'This email or phone is already registered. Please contact the gym.';
    END IF;
    INSERT INTO public.members (id, gym_id, branch_id, member_code, full_name, email, phone,
      fitness_goal, health_consent_given, health_consent_at, referral_code, loyalty_points, status)
    VALUES (v_id, p_gym_id, p_branch_id, 'GYM-' || v_id::text, v_name, v_email, v_phone,
      p_goal, TRUE, NOW(), 'REF-' || v_id::text, 50, 'pending');
  ELSIF v_message = '' THEN
    RAISE EXCEPTION 'Please enter your enquiry';
  END IF;
  INSERT INTO public.leads (gym_id, branch_id, full_name, email, phone, source, stage, interested_plan, notes)
  VALUES (p_gym_id, p_branch_id, coalesce(nullif(v_name, ''), 'Website Visitor'), nullif(v_email, ''),
    nullif(v_phone, ''), 'website', 'new', CASE WHEN p_kind = 'registration' THEN p_goal ELSE 'Enquiry' END,
    CASE WHEN p_kind = 'registration' THEN 'Registered via website' ELSE v_message END);
END;
$$;
REVOKE ALL ON FUNCTION public.submit_website_request(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_website_request(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN) TO anon, authenticated;

ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS schedule_day TEXT
  CHECK (schedule_day IN ('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'));
CREATE UNIQUE INDEX IF NOT EXISTS idx_weekly_member_booking ON public.bookings
  (gym_id, branch_id, member_id, booking_date, schedule_day)
  WHERE schedule_day IS NOT NULL AND status = 'confirmed';

CREATE OR REPLACE FUNCTION public.website_weekly_schedule(
  p_gym_id UUID, p_branch_id UUID, p_action TEXT, p_day TEXT DEFAULT NULL, p_date DATE DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_member public.members%ROWTYPE;
  v_title TEXT;
  v_slot TEXT;
  v_day INTEGER;
  v_today DATE := (NOW() AT TIME ZONE 'Asia/Kolkata')::date;
  v_result JSONB;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Please log in to book a class'; END IF;
  IF p_action IS NULL OR p_action NOT IN ('list', 'book', 'cancel') THEN RAISE EXCEPTION 'Invalid booking action'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.gyms WHERE id = p_gym_id AND status IN ('active', 'trial')) OR
    NOT EXISTS (SELECT 1 FROM public.branches WHERE id = p_branch_id AND gym_id = p_gym_id AND is_active) THEN
    RAISE EXCEPTION 'Invalid gym branch';
  END IF;
  SELECT * INTO v_member FROM public.members WHERE gym_id = p_gym_id AND user_id = auth.uid() ORDER BY created_at LIMIT 1 FOR UPDATE;
  IF NOT FOUND THEN
    IF p_action = 'list' THEN RETURN '[]'::jsonb; END IF;
    RAISE EXCEPTION 'Please contact the gym to link your member account';
  END IF;
  IF p_action <> 'list' THEN
    v_day := array_position(ARRAY['SUN','MON','TUE','WED','THU','FRI','SAT'], p_day) - 1;
    IF v_day IS NULL OR v_day = 0 OR p_date IS NULL OR p_date < v_today OR p_date > v_today + 7
      OR extract(dow FROM p_date)::integer <> v_day THEN
      RAISE EXCEPTION 'Choose a valid upcoming training day';
    END IF;
    IF p_action = 'cancel' THEN
      UPDATE public.bookings SET status = 'cancelled' WHERE gym_id = p_gym_id AND branch_id = p_branch_id
        AND member_id = v_member.id AND schedule_day = p_day AND booking_date = p_date AND status = 'confirmed';
    ELSE
      IF v_member.status <> 'active' OR NOT EXISTS (SELECT 1 FROM public.memberships WHERE member_id = v_member.id
        AND gym_id = p_gym_id AND status = 'active' AND start_date <= p_date AND end_date >= p_date) THEN
        RAISE EXCEPTION 'An active membership covering the class date is required';
      END IF;
      v_title := (ARRAY['Chest & Triceps','Back & Biceps','Legs & Glutes','Shoulders & Abs','Full Body Strength','Cardio & Core HIIT'])[v_day];
      v_slot := CASE WHEN p_day = 'SAT' THEN '08:00' ELSE '18:30' END;
      INSERT INTO public.bookings (gym_id, branch_id, member_id, customer_name, customer_email,
        service_name, schedule_day, booking_date, slot_time, amount, payment_status, status)
      VALUES (p_gym_id, p_branch_id, v_member.id, v_member.full_name, v_member.email,
        p_day || ' — ' || v_title, p_day, p_date, v_slot, 0, 'free', 'confirmed') ON CONFLICT DO NOTHING;
    END IF;
  END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', id, 'schedule_day', schedule_day,
    'date', booking_date, 'status', status)), '[]'::jsonb) INTO v_result
  FROM public.bookings WHERE gym_id = p_gym_id AND branch_id = p_branch_id AND member_id = v_member.id
    AND schedule_day IS NOT NULL AND status = 'confirmed' AND booking_date BETWEEN v_today AND v_today + 7;
  RETURN v_result;
END;
$$;
REVOKE ALL ON FUNCTION public.website_weekly_schedule(UUID, UUID, TEXT, TEXT, DATE) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.website_weekly_schedule(UUID, UUID, TEXT, TEXT, DATE) TO authenticated;
