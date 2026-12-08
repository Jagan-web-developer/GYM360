-- ============================================================================
-- GYM 360 Migration 007: Atomic Transactional RPCs, Views, Concurrency Guards
-- ============================================================================

-- 1. Atomic Product Purchase (Prevents negative stock under concurrent checkouts)
CREATE OR REPLACE FUNCTION public.place_product_order_atomic(
  p_gym_id UUID,
  p_branch_id UUID,
  p_member_id UUID,
  p_customer_name TEXT,
  p_customer_email TEXT,
  p_channel TEXT,
  p_fulfillment TEXT,
  p_payment_method TEXT,
  p_items JSONB -- [{ "product_id": "uuid", "quantity": 2 }]
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order_id UUID := gen_random_uuid();
  v_order_number TEXT := 'ORD-' || to_char(NOW(), 'YYYYMMDD') || '-' || upper(substr(gen_random_uuid()::text, 1, 6));
  v_item JSONB;
  v_prod RECORD;
  v_inv RECORD;
  v_qty INTEGER;
  v_subtotal NUMERIC(12,2) := 0;
  v_gst_total NUMERIC(12,2) := 0;
  v_line_total NUMERIC(12,2);
  v_line_gst NUMERIC(12,2);
BEGIN
  IF jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Order must contain at least one item';
  END IF;

  INSERT INTO public.orders (
    id, gym_id, branch_id, member_id, customer_name, customer_email,
    order_number, channel, fulfillment_type, subtotal, gst_amount, total_amount,
    payment_method, payment_status, order_status
  ) VALUES (
    v_order_id, p_gym_id, p_branch_id, p_member_id, p_customer_name, p_customer_email,
    v_order_number, p_channel, p_fulfillment, 0, 0, 0,
    p_payment_method, CASE WHEN p_payment_method IN ('cash','upi','card') THEN 'paid' ELSE 'pending' END, 'placed'
  );

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_qty := (v_item->>'quantity')::INTEGER;
    IF v_qty <= 0 THEN
      RAISE EXCEPTION 'Quantity must be positive';
    END IF;

    SELECT * INTO v_prod FROM public.products
    WHERE id = (v_item->>'product_id')::UUID AND gym_id = p_gym_id AND is_active = TRUE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product not found or inactive';
    END IF;

    -- Lock inventory row FOR UPDATE to prevent concurrent overselling / negative stock
    SELECT * INTO v_inv FROM public.inventory
    WHERE gym_id = p_gym_id AND product_id = v_prod.id
      AND (branch_id = p_branch_id OR branch_id IS NULL)
    ORDER BY branch_id NULLS LAST
    LIMIT 1
    FOR UPDATE;

    IF NOT FOUND OR v_inv.current_stock < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for % (available: %)', v_prod.name, COALESCE(v_inv.current_stock, 0);
    END IF;

    UPDATE public.inventory
    SET current_stock = current_stock - v_qty
    WHERE id = v_inv.id;

    INSERT INTO public.stock_transactions (gym_id, branch_id, product_id, tx_type, quantity, reference_id, notes)
    VALUES (p_gym_id, p_branch_id, v_prod.id, 'sale', -v_qty, v_order_id, 'Order ' || v_order_number);

    v_line_total := ROUND((v_prod.price * v_qty)::numeric, 2);
    v_line_gst := ROUND((v_line_total * (v_prod.gst_pct / 100.0))::numeric, 2);
    v_subtotal := v_subtotal + v_line_total;
    v_gst_total := v_gst_total + v_line_gst;

    INSERT INTO public.order_items (gym_id, order_id, product_id, product_name, quantity, unit_price, gst_pct, line_total)
    VALUES (p_gym_id, v_order_id, v_prod.id, v_prod.name, v_qty, v_prod.price, v_prod.gst_pct, v_line_total + v_line_gst);
  END LOOP;

  UPDATE public.orders
  SET subtotal = v_subtotal, gst_amount = v_gst_total, total_amount = v_subtotal + v_gst_total
  WHERE id = v_order_id;

  IF p_payment_method IN ('cash','upi','card') THEN
    INSERT INTO public.income (gym_id, branch_id, category, description, amount, payment_mode)
    VALUES (p_gym_id, p_branch_id, 'product_sales', 'POS Order ' || v_order_number, v_subtotal + v_gst_total, CASE WHEN p_payment_method = 'cash' THEN 'cash' ELSE 'upi' END);
  END IF;

  RETURN v_order_id;
END;
$$;

-- 2. Atomic Service Booking (Prevents duplicate bookings & capacity overflow)
CREATE OR REPLACE FUNCTION public.book_service_slot_atomic(
  p_gym_id UUID,
  p_branch_id UUID,
  p_service_id UUID,
  p_member_id UUID,
  p_customer_name TEXT,
  p_customer_email TEXT,
  p_booking_date DATE,
  p_slot_time TIME
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_service RECORD;
  v_slot RECORD;
  v_booking_id UUID := gen_random_uuid();
  v_status TEXT := 'confirmed';
BEGIN
  SELECT * INTO v_service FROM public.services WHERE id = p_service_id AND gym_id = p_gym_id AND status = 'active';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Service not found or inactive';
  END IF;

  -- Prevent duplicate active booking for same member/customer on same slot
  IF EXISTS (
    SELECT 1 FROM public.bookings
    WHERE gym_id = p_gym_id AND service_id = p_service_id
      AND booking_date = p_booking_date AND slot_time = to_char(p_slot_time, 'HH24:MI')
      AND status IN ('confirmed','waitlisted')
      AND ((p_member_id IS NOT NULL AND member_id = p_member_id) OR (customer_email IS NOT NULL AND customer_email = p_customer_email))
  ) THEN
    RAISE EXCEPTION 'Duplicate booking detected for this time slot';
  END IF;

  -- Ensure slot exists, then lock FOR UPDATE
  INSERT INTO public.service_slots (gym_id, branch_id, service_id, slot_date, start_time, end_time, capacity)
  VALUES (p_gym_id, p_branch_id, p_service_id, p_booking_date, p_slot_time, p_slot_time + (v_service.duration_minutes || ' minutes')::interval, v_service.max_capacity)
  ON CONFLICT (service_id, branch_id, slot_date, start_time) DO NOTHING;

  SELECT * INTO v_slot FROM public.service_slots
  WHERE service_id = p_service_id AND branch_id IS NOT DISTINCT FROM p_branch_id
    AND slot_date = p_booking_date AND start_time = p_slot_time
  FOR UPDATE;

  IF v_slot.booked_count >= v_slot.capacity THEN
    v_status := 'waitlisted';
  ELSE
    UPDATE public.service_slots SET booked_count = booked_count + 1 WHERE id = v_slot.id;
  END IF;

  INSERT INTO public.bookings (
    id, gym_id, branch_id, service_id, service_slot_id, member_id,
    customer_name, customer_email, service_name, booking_date, slot_time, amount, status
  ) VALUES (
    v_booking_id, p_gym_id, p_branch_id, p_service_id, v_slot.id, p_member_id,
    p_customer_name, p_customer_email, v_service.name, p_booking_date, to_char(p_slot_time, 'HH24:MI'), v_service.price, v_status
  );

  RETURN v_booking_id;
END;
$$;

-- 3. Atomic Check-In (Blocks expired memberships & prevents duplicate same-day active check-ins)
CREATE OR REPLACE FUNCTION public.member_checkin_atomic(
  p_gym_id UUID,
  p_branch_id UUID,
  p_identifier TEXT, -- member_code, phone, or qr_token
  p_method TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member RECORD;
  v_active_plan RECORD;
  v_existing_checkin RECORD;
  v_att_id UUID;
BEGIN
  SELECT * INTO v_member FROM public.members
  WHERE gym_id = p_gym_id
    AND (member_code = p_identifier OR phone = p_identifier OR qr_token = p_identifier)
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'Member not found');
  END IF;

  IF v_member.status <> 'active' THEN
    INSERT INTO public.attendance (gym_id, branch_id, subject_type, member_id, method, status, denial_reason)
    VALUES (p_gym_id, p_branch_id, 'member', v_member.id, p_method, 'denied', 'Member status is ' || v_member.status);
    RETURN jsonb_build_object('allowed', false, 'reason', 'Member status is ' || v_member.status, 'member_name', v_member.full_name);
  END IF;

  SELECT * INTO v_active_plan FROM public.memberships
  WHERE member_id = v_member.id AND status = 'active' AND end_date >= CURRENT_DATE
  ORDER BY end_date DESC LIMIT 1;

  IF NOT FOUND THEN
    INSERT INTO public.attendance (gym_id, branch_id, subject_type, member_id, method, status, denial_reason)
    VALUES (p_gym_id, p_branch_id, 'member', v_member.id, p_method, 'denied', 'Membership expired or missing');
    RETURN jsonb_build_object('allowed', false, 'reason', 'Expired or missing active membership', 'member_name', v_member.full_name);
  END IF;

  -- Check if already checked in today without check-out (allow check-out or block duplicate)
  SELECT * INTO v_existing_checkin FROM public.attendance
  WHERE member_id = v_member.id AND attendance_date = CURRENT_DATE AND status = 'checked_in' AND check_out_at IS NULL
  ORDER BY check_in_at DESC LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'Already checked in today (check out first)', 'attendance_id', v_existing_checkin.id, 'member_name', v_member.full_name);
  END IF;

  INSERT INTO public.attendance (gym_id, branch_id, subject_type, member_id, method, status)
  VALUES (p_gym_id, p_branch_id, 'member', v_member.id, p_method, 'checked_in')
  RETURNING id INTO v_att_id;

  RETURN jsonb_build_object('allowed', true, 'attendance_id', v_att_id, 'member_name', v_member.full_name, 'plan', v_active_plan.plan_name, 'expires_on', v_active_plan.end_date);
END;
$$;

-- 4. Summary Analytics View for Gym Admin Dashboard
CREATE OR REPLACE VIEW public.v_gym_financial_summary AS
SELECT
  g.id AS gym_id,
  COALESCE((SELECT SUM(i.amount) FROM public.income i WHERE i.gym_id = g.id AND date_trunc('month', i.recorded_on) = date_trunc('month', CURRENT_DATE)), 0) AS monthly_income,
  COALESCE((SELECT SUM(e.amount) FROM public.expenses e WHERE e.gym_id = g.id AND date_trunc('month', e.recorded_on) = date_trunc('month', CURRENT_DATE)), 0) AS monthly_expenses,
  COALESCE((SELECT SUM(inv.total_amount - inv.paid_amount) FROM public.invoices inv WHERE inv.gym_id = g.id AND inv.status IN ('unpaid','partial')), 0) AS pending_payments
FROM public.gyms g;
