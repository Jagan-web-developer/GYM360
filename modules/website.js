import { ENV, isSupabaseConfigured } from '../config/env.js';
import { getSupabase, getActiveSession, readSandbox } from '../assets/js/supabase-client.js';
import { mutateSandbox } from './api.js';

export const WEEKLY_CLASSES = [
  { day: 'SUN', title: 'Rest / Active Recovery', time: 'All Day', slot: null },
  { day: 'MON', title: 'Chest & Triceps', time: '6:30 PM', slot: '18:30' },
  { day: 'TUE', title: 'Back & Biceps', time: '6:30 PM', slot: '18:30' },
  { day: 'WED', title: 'Legs & Glutes', time: '6:30 PM', slot: '18:30' },
  { day: 'THU', title: 'Shoulders & Abs', time: '6:30 PM', slot: '18:30' },
  { day: 'FRI', title: 'Full Body Strength', time: '6:30 PM', slot: '18:30' },
  { day: 'SAT', title: 'Cardio & Core HIIT', time: '8:00 AM', slot: '08:00' }
];

export function websiteContext() {
  if (!isSupabaseConfigured()) return { gymId: 'gym-1', branchId: 'br-1' };
  if (!ENV.PUBLIC_GYM_ID || !ENV.PUBLIC_BRANCH_ID) throw new Error('Website gym and branch are not configured. Please contact the gym.');
  return { gymId: ENV.PUBLIC_GYM_ID, branchId: ENV.PUBLIC_BRANCH_ID };
}

// Match the gym's India calendar, including around midnight and month boundaries.
export function scheduleDate(day, now = new Date()) {
  const index = WEEKLY_CLASSES.findIndex((entry) => entry.day === day);
  if (index < 0) throw new Error('Invalid schedule day.');
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now).map((part) => [part.type, part.value]));
  const date = new Date(`${parts.year}-${parts.month}-${parts.day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + (index - date.getUTCDay() + 7) % 7);
  return date.toISOString().slice(0, 10);
}

function guestId() {
  const key = 'gym360_schedule_visitor';
  let id = localStorage.getItem(key);
  if (!id) { id = crypto.randomUUID(); localStorage.setItem(key, id); }
  return `guest:${id}`;
}

export async function weeklySchedule(action = 'list', day = null) {
  const { gymId, branchId } = websiteContext();
  if (!['list', 'book', 'cancel'].includes(action)) throw new Error('Invalid booking action.');
  const entry = WEEKLY_CLASSES.find((item) => item.day === day);
  if (action !== 'list' && !entry?.slot) throw new Error('Choose a training day from Monday to Saturday.');
  const date = day ? scheduleDate(day) : null;
  const sb = await getSupabase();
  if (sb) {
    const { data: { user }, error: authError } = await sb.auth.getUser();
    if (authError) throw new Error(authError.message);
    if (!user) {
      if (action === 'list') return [];
      throw new Error('Please log in with your member account to book a class.');
    }
    const { data, error } = await sb.rpc('website_weekly_schedule', {
      p_gym_id: gymId, p_branch_id: branchId, p_action: action, p_day: day, p_date: date
    });
    if (error) throw new Error(error.message);
    return data || [];
  }
  const session = await getActiveSession();
  const owner = session?.id || guestId();
  const update = (db) => {
    const own = (b) => b.gym_id === gymId && b.branch_id === branchId && b.schedule_owner === owner && b.schedule_day;
    if (action !== 'list') {
      const matches = db.bookings.filter((b) => own(b) && b.schedule_day === day && b.date === date);
      if (action === 'cancel') matches.forEach((b) => { b.status = 'cancelled'; });
      else if (!matches.some((b) => b.status === 'confirmed')) {
        db.bookings.unshift({ id: crypto.randomUUID(), gym_id: gymId, branch_id: branchId,
          schedule_owner: owner, schedule_day: day, service_name: `${day} — ${entry.title}`,
          customer_name: session?.name || 'Website Guest', customer_email: session?.email || '',
          date, slot_time: entry.slot, amount: 0, payment_status: 'free', status: 'confirmed' });
      }
    }
    return db.bookings.filter((b) => own(b) && b.status === 'confirmed' && b.date === scheduleDate(b.schedule_day));
  };
  return action === 'list' ? update(readSandbox()) : mutateSandbox(update);
}

const normalizePhone = (value) => String(value || '').replace(/\D/g, '');

export async function submitWebsiteRequest({ kind, name, email = '', phone = '', goal = '', message = '', consent = false }) {
  const { gymId, branchId } = websiteContext();
  name = String(name || '').trim(); email = String(email).trim().toLowerCase();
  phone = normalizePhone(phone); goal = String(goal).trim(); message = String(message).trim();
  if (!['registration', 'enquiry'].includes(kind)) throw new Error('Invalid request.');
  if (name.length > 120 || email.length > 254 || goal.length > 200 || message.length > 2000) throw new Error('Please shorten your input.');
  if ((kind === 'registration' || phone) && !/^\d{10,15}$/.test(phone)) throw new Error('Enter a valid phone number (10–15 digits).');
  if (kind === 'registration' && (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !consent)) throw new Error('Enter your name, valid email, and accept the consent checkbox.');
  if (kind === 'enquiry' && !message) throw new Error('Please enter your enquiry.');
  name ||= 'Website Visitor';
  const sb = await getSupabase();
  if (sb) {
    const { error } = await sb.rpc('submit_website_request', { p_gym_id: gymId, p_branch_id: branchId,
      p_kind: kind, p_name: name, p_email: email, p_phone: phone, p_goal: goal, p_message: message, p_consent: consent });
    if (error) throw new Error(error.message);
    return { mode: 'supabase' };
  }
  mutateSandbox((db) => {
    if (kind === 'registration') {
      if (db.members.some((m) => m.gym_id === gymId && ((m.email || '').trim().toLowerCase() === email || normalizePhone(m.phone) === phone))) {
        throw new Error('This email or phone is already registered. Please contact the gym.');
      }
      const id = crypto.randomUUID(), code = `GYM-${id}`;
      db.members.unshift({ id, gym_id: gymId, branch_id: branchId, member_code: code, full_name: name,
        email, phone, goal, health_consent: true, referral_code: `REF-${id}`, loyalty_points: 50, status: 'pending' });
    }
    db.leads.unshift({ id: crypto.randomUUID(), gym_id: gymId, branch_id: branchId, full_name: name,
      phone, email, source: 'website', stage: 'new', interested_plan: kind === 'registration' ? goal : 'Enquiry',
      notes: kind === 'registration' ? 'Registered via website' : message });
  });
  return { mode: 'sandbox' };
}
