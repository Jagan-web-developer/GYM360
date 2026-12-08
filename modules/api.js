import { isSupabaseConfigured } from '../config/env.js';
import { getSupabase, readSandbox, writeSandbox, getActiveSession } from '../assets/js/supabase-client.js';
import { calcGstBreakdown, fromPaise, toPaise, todayISO } from '../assets/js/export-utils.js';

const DEFAULT_GYM_ID = 'gym-1';
export function getTenantContext(session, selectedBranchId = '') { return { gymId: session?.gym_id || DEFAULT_GYM_ID, branchId: selectedBranchId || session?.branch_id || '' }; }
export function filterTenantRows(rows, session, selectedBranchId = '') {
  if (!Array.isArray(rows)) return [];
  if (session?.role === 'super_admin') return rows;
  const { gymId, branchId } = getTenantContext(session, selectedBranchId);
  return rows.filter((r) => { if (r.gym_id && r.gym_id !== gymId) return false; if (branchId && r.branch_id && r.branch_id !== branchId) return false; return true; });
}
export async function loadStore(session) {
  const sb = await getSupabase();
  if (!sb) return { mode: 'sandbox', db: readSandbox() };
  const gymId = session?.gym_id;
  const [gyms, branches, members, memberships, membership_plans, attendance, leads, services, products, bookings, orders, equipment, lockers, invoices, income, expenses, trainers, staff, payroll, tickets, notifications, audit_logs] = await Promise.all([
    sb.from('gyms').select('*'), gymId ? sb.from('branches').select('*').eq('gym_id', gymId) : sb.from('branches').select('*'),
    gymId ? sb.from('members').select('*').eq('gym_id', gymId) : sb.from('members').select('*'), gymId ? sb.from('memberships').select('*').eq('gym_id', gymId) : sb.from('memberships').select('*'),
    gymId ? sb.from('membership_plans').select('*').eq('gym_id', gymId) : sb.from('membership_plans').select('*').eq('is_active', true),
    gymId ? sb.from('attendance').select('*').eq('gym_id', gymId).order('created_at', { ascending: false }).limit(200) : Promise.resolve({ data: [] }),
    gymId ? sb.from('leads').select('*').eq('gym_id', gymId) : Promise.resolve({ data: [] }),
    gymId ? sb.from('services').select('*').eq('gym_id', gymId) : sb.from('services').select('*').eq('status', 'active'),
    gymId ? sb.from('products').select('*, inventory(current_stock, min_stock_level, batch_number, expires_on)').eq('gym_id', gymId) : sb.from('products').select('*, inventory(current_stock)').eq('is_active', true),
    gymId ? sb.from('bookings').select('*').eq('gym_id', gymId) : Promise.resolve({ data: [] }), gymId ? sb.from('orders').select('*').eq('gym_id', gymId) : Promise.resolve({ data: [] }),
    gymId ? sb.from('equipment').select('*').eq('gym_id', gymId) : Promise.resolve({ data: [] }), gymId ? sb.from('lockers').select('*').eq('gym_id', gymId) : Promise.resolve({ data: [] }),
    gymId ? sb.from('invoices').select('*').eq('gym_id', gymId) : Promise.resolve({ data: [] }), gymId ? sb.from('income').select('*').eq('gym_id', gymId) : Promise.resolve({ data: [] }),
    gymId ? sb.from('expenses').select('*').eq('gym_id', gymId) : Promise.resolve({ data: [] }), gymId ? sb.from('trainers').select('*').eq('gym_id', gymId) : sb.from('trainers').select('*').eq('is_active', true),
    gymId ? sb.from('staff').select('*').eq('gym_id', gymId) : Promise.resolve({ data: [] }), gymId ? sb.from('payroll').select('*').eq('gym_id', gymId) : Promise.resolve({ data: [] }),
    sb.from('support_tickets').select('*'), sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(50), sb.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(50)
  ]);
  const sandboxFallback = readSandbox();
  return {
    mode: 'supabase',
    db: {
      ...sandboxFallback, gyms: gyms.data || [], branches: branches.data || [],
      members: (members.data || []).map((m) => ({ ...m, trainer_id: m.assigned_trainer_id, goal: m.fitness_goal, health_consent: m.health_consent_given })),
      memberships: memberships.data || [], membership_plans: membership_plans.data || [], attendance: attendance.data || [], leads: leads.data || [],
      services: (services.data || []).map((s) => ({ ...s, duration: s.duration_minutes, capacity: s.max_capacity, addon: s.is_membership_addon })),
      products: (products.data || []).map((p) => ({ ...p, category: p.category_name, gst: p.gst_pct, stock: p.inventory?.[0]?.current_stock ?? 0, min_stock: p.inventory?.[0]?.min_stock_level ?? 5, batch: p.inventory?.[0]?.batch_number ?? '', expiry: p.inventory?.[0]?.expires_on ?? '' })),
      bookings: (bookings.data || []).map((b) => ({ ...b, date: b.booking_date })), orders: orders.data || [], equipment: equipment.data || [], lockers: lockers.data || [], invoices: invoices.data || [],
      income: income.data || [], expenses: expenses.data || [], trainers: trainers.data || [], staff: staff.data || [], payroll: payroll.data || [],
      tickets: tickets.data || [], notifications: notifications.data || [], audit_logs: audit_logs.data || []
    }
  };
}
export function mutateSandbox(fn) { const db = readSandbox(); const result = fn(db); writeSandbox(db); window.dispatchEvent(new CustomEvent('gym360:data-updated')); return result; }
export async function recordAudit(actor, action, entity, detail, gymId = null) {
  const sb = await getSupabase();
  if (sb) { await sb.from('audit_logs').insert({ gym_id: gymId, action, entity_type: entity, metadata: { detail } }); return; }
  mutateSandbox((db) => { db.audit_logs.unshift({ id: 'al-' + Date.now(), gym_id: gymId, actor: actor || 'system', action, entity, detail, time: new Date().toISOString().slice(0, 16).replace('T', ' ') }); });
}
export async function checkInMember({ gymId = DEFAULT_GYM_ID, branchId = 'br-1', identifier, method = 'manual' }) {
  const cleanId = String(identifier || '').trim(); if (!cleanId) return { allowed: false, reason: 'Please enter Member ID, phone, or QR token.' };
  const sb = await getSupabase();
  if (sb) { const { data, error } = await sb.rpc('member_checkin_atomic', { p_gym_id: gymId, p_branch_id: branchId || null, p_identifier: cleanId, p_method: method }); return error ? { allowed: false, reason: error.message } : data; }
  return mutateSandbox((db) => {
    const today = todayISO(), member = db.members.find((m) => m.gym_id === gymId && (m.member_code.toLowerCase() === cleanId.toLowerCase() || m.phone === cleanId));
    if (!member) return { allowed: false, reason: 'Member not found in this gym.' };
    if (member.status !== 'active') { db.attendance.unshift({ id: 'att-' + Date.now(), gym_id: gymId, branch_id: branchId, subject_type: 'member', subject_id: member.id, name: member.full_name, code: member.member_code, method, date: today, check_in: new Date().toLocaleTimeString(), check_out: null, status: 'denied', denial_reason: `Member status is ${member.status}`, hour: new Date().getHours() }); return { allowed: false, reason: `Access denied: member is ${member.status}.`, member_name: member.full_name }; }
    const activePlan = db.memberships.find((ms) => ms.member_id === member.id && ms.status === 'active' && ms.end_date >= today);
    if (!activePlan) { db.attendance.unshift({ id: 'att-' + Date.now(), gym_id: gymId, branch_id: branchId, subject_type: 'member', subject_id: member.id, name: member.full_name, code: member.member_code, method, date: today, check_in: new Date().toLocaleTimeString(), check_out: null, status: 'denied', denial_reason: 'Membership expired', hour: new Date().getHours() }); return { allowed: false, reason: 'Access denied: membership expired or missing.', member_name: member.full_name }; }
    const alreadyIn = db.attendance.find((a) => a.subject_id === member.id && a.date === today && a.status === 'checked_in' && !a.check_out);
    if (alreadyIn) return { allowed: false, reason: 'Duplicate check-in blocked: member is already checked in today.', attendance_id: alreadyIn.id, member_name: member.full_name };
    const att = { id: 'att-' + Date.now(), gym_id: gymId, branch_id: branchId, subject_type: 'member', subject_id: member.id, name: member.full_name, code: member.member_code, method, date: today, check_in: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), check_out: null, status: 'checked_in', hour: new Date().getHours() };
    db.attendance.unshift(att); return { allowed: true, attendance_id: att.id, member_name: member.full_name, plan: activePlan.plan_name, expires_on: activePlan.end_date };
  });
}
export async function placeProductOrder({ gymId = DEFAULT_GYM_ID, branchId = 'br-1', memberId = null, customerName, customerEmail, channel = 'online', fulfillment = 'pickup', paymentMethod = 'upi', couponCode = '', items = [] }) {
  if (!items.length) throw new Error('Cart is empty');
  const sb = await getSupabase();
  if (sb) { const { data, error } = await sb.rpc('place_product_order_atomic', { p_gym_id: gymId, p_branch_id: branchId || null, p_member_id: memberId, p_customer_name: customerName, p_customer_email: customerEmail || null, p_channel: channel, p_fulfillment: fulfillment, p_payment_method: paymentMethod, p_items: items.map((i) => ({ product_id: i.product_id, quantity: Number(i.qty) })) }); if (error) throw new Error(error.message); return { order_id: data }; }
  return mutateSandbox((db) => {
    let subtotalPaise = 0, gstPaise = 0; const orderItems = [];
    for (const item of items) {
      const qty = Number(item.qty); if (!Number.isInteger(qty) || qty <= 0) throw new Error('Invalid quantity');
      const prod = db.products.find((p) => p.id === item.product_id && p.gym_id === gymId); if (!prod) throw new Error('Product not found');
      if (prod.stock < qty) throw new Error(`Insufficient stock for ${prod.name} (available: ${prod.stock})`);
      prod.stock -= qty; const lineSubPaise = toPaise(prod.price) * qty; subtotalPaise += lineSubPaise; gstPaise += Math.round(lineSubPaise * (Number(prod.gst || 0) / 100));
      orderItems.push({ product_id: prod.id, name: prod.name, qty, price: prod.price });
    }
    let discountPaise = 0;
    if (couponCode) { const c = db.coupons.find((cp) => cp.code.toUpperCase() === couponCode.trim().toUpperCase() && cp.active); if (c) discountPaise = Math.round(subtotalPaise * (c.discount_pct / 100)); }
    const totalPaise = Math.max(0, subtotalPaise - discountPaise + gstPaise), orderNumber = `ORD-${todayISO().replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
    const order = { id: 'ord-' + Date.now(), gym_id: gymId, branch_id: branchId, order_number: orderNumber, customer: customerName, email: customerEmail || '', channel, fulfillment, subtotal: fromPaise(subtotalPaise), discount: fromPaise(discountPaise), gst: fromPaise(gstPaise), total: fromPaise(totalPaise), payment_method: paymentMethod, payment_status: paymentMethod === 'razorpay' ? 'pending' : 'paid', order_status: 'placed', date: todayISO(), items: orderItems };
    db.orders.unshift(order);
    const breakdown = calcGstBreakdown(fromPaise(subtotalPaise - discountPaise), 18);
    db.invoices.unshift({ id: 'inv-' + Date.now(), gym_id: gymId, branch_id: branchId, number: 'INV-' + orderNumber.slice(-6), customer: customerName, email: customerEmail || '', type: 'product', taxable: fromPaise(subtotalPaise - discountPaise), gst: 18, total: order.total, paid: order.payment_status === 'paid' ? order.total : 0, status: order.payment_status === 'paid' ? 'paid' : 'unpaid', date: todayISO() });
    if (order.payment_status === 'paid') db.income.unshift({ id: 'inc-' + Date.now(), gym_id: gymId, branch_id: branchId, category: 'product_sales', description: `Order ${orderNumber} (${customerName})`, amount: order.total, mode: paymentMethod === 'cash' ? 'cash' : 'upi', date: todayISO() });
    return { order, breakdown };
  });
}
export async function bookServiceSlot({ gymId = DEFAULT_GYM_ID, branchId = 'br-1', serviceId, memberId = null, customerName, customerEmail, date, slotTime }) {
  const sb = await getSupabase();
  if (sb) { const { data, error } = await sb.rpc('book_service_slot_atomic', { p_gym_id: gymId, p_branch_id: branchId || null, p_service_id: serviceId, p_member_id: memberId, p_customer_name: customerName, p_customer_email: customerEmail || null, p_booking_date: date, p_slot_time: slotTime }); if (error) throw new Error(error.message); return { booking_id: data }; }
  return mutateSandbox((db) => {
    const srv = db.services.find((s) => s.id === serviceId && s.gym_id === gymId && s.status === 'active'); if (!srv) throw new Error('Service not available');
    if (db.bookings.find((b) => b.gym_id === gymId && b.service_id === serviceId && b.date === date && b.slot_time === slotTime && b.status !== 'cancelled' && ((customerEmail && b.customer_email === customerEmail) || b.customer_name === customerName))) throw new Error('Duplicate booking: already booked for this time slot.');
    const existingConfirmed = db.bookings.filter((b) => b.gym_id === gymId && b.service_id === serviceId && b.date === date && b.slot_time === slotTime && b.status === 'confirmed').length;
    const status = existingConfirmed >= Number(srv.capacity || 1) ? 'waitlisted' : 'confirmed';
    const booking = { id: 'bk-' + Date.now(), gym_id: gymId, branch_id: branchId, service_id: serviceId, service_name: srv.name, customer_name: customerName, customer_email: customerEmail || '', date, slot_time: slotTime, amount: srv.price, payment_status: Number(srv.price) === 0 ? 'free' : 'paid', status };
    db.bookings.unshift(booking);
    if (status === 'confirmed' && Number(srv.price) > 0) db.income.unshift({ id: 'inc-' + Date.now(), gym_id: gymId, branch_id: branchId, category: srv.name.toLowerCase().includes('steam') ? 'steam_bath' : 'service', description: `${srv.name} booking (${customerName})`, amount: Number(srv.price), mode: 'upi', date: todayISO() });
    return { booking };
  });
}
export async function convertLeadToMember(leadId, gymId = DEFAULT_GYM_ID) {
  return mutateSandbox((db) => {
    const lead = db.leads.find((l) => l.id === leadId && l.gym_id === gymId); if (!lead) throw new Error('Lead not found');
    const existing = db.members.find((m) => m.gym_id === gymId && ((lead.email && m.email === lead.email) || (lead.phone && m.phone === lead.phone)));
    if (existing) { lead.stage = 'converted'; return { member: existing, reused: true }; }
    const code = 'GYM' + String(db.members.length + 1).padStart(3, '0');
    const member = { id: 'mem-' + Date.now(), gym_id: gymId, branch_id: lead.branch_id || 'br-1', member_code: code, full_name: lead.full_name, email: lead.email || '', phone: lead.phone || '0000000000', emergency_contact: '', trainer_id: '', goal: lead.interested_plan || 'General Fitness', health_consent: false, health_notes: '', referral_code: 'REF-' + code, loyalty_points: 100, status: 'pending', family_group: '' };
    db.members.unshift(member); lead.stage = 'converted'; return { member, reused: false };
  });
}
export async function callEdgeFunction(fnName, payload) {
  const sb = await getSupabase(); if (!sb || !isSupabaseConfigured()) return { ok: false, unconfigured: true, message: `Edge Function '${fnName}' requires live Supabase configuration.` };
  const { data, error } = await sb.functions.invoke(fnName, { body: payload }); return error ? { ok: false, error: error.message } : { ok: true, data };
}
export async function subscribeRealtime(onChange) {
  window.addEventListener('gym360:data-updated', onChange); window.addEventListener('storage', onChange);
  const sb = await getSupabase(); if (!sb) return () => { window.removeEventListener('gym360:data-updated', onChange); window.removeEventListener('storage', onChange); };
  const session = await getActiveSession();
  const channel = sb.channel('gym360-live').on('postgres_changes', { event: '*', schema: 'public', filter: session?.gym_id ? `gym_id=eq.${session.gym_id}` : undefined }, onChange).subscribe();
  return () => { sb.removeChannel(channel); window.removeEventListener('gym360:data-updated', onChange); window.removeEventListener('storage', onChange); };
}
