import { isSupabaseConfigured } from '../../config/env.js';
import { applyTheme } from './theme.js';
import { showToast, todayISO } from './export-utils.js';
import { ROLES, getActiveSession, getSupabase, setSandboxSession } from './supabase-client.js';
import { mutateSandbox } from '../../modules/api.js';

applyTheme();
const roleRoutes = Object.fromEntries(ROLES.map((r) => [r.code, r.path]));
const badge = document.getElementById('authModeBadge');
if (badge) badge.textContent = isSupabaseConfigured() ? '● Live Supabase Auth Connected' : '● Sandbox Mode (Configure config/env.js for Live Auth)';
const quickGrid = document.getElementById('roleQuickGrid');
if (quickGrid) {
  quickGrid.innerHTML = ROLES.map((r) => `<button type="button" class="role-quick-btn" data-role="${r.code}">${r.label}</button>`).join('');
  quickGrid.querySelectorAll('[data-role]').forEach((btn) => {
    btn.onclick = () => {
      if (isSupabaseConfigured()) { showToast('Live Supabase Auth is active — please sign in with your credentials.', 'warning'); return; }
      const role = btn.dataset.role; setSandboxSession(role); window.location.href = roleRoutes[role] || 'member/';
    };
  });
}
const loginForm = document.getElementById('loginForm');
if (loginForm) {
  loginForm.onsubmit = async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim(), password = document.getElementById('loginPass').value;
    const sb = await getSupabase();
    if (sb) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) { showToast(error.message, 'error'); return; }
      const sess = await getActiveSession(); window.location.href = roleRoutes[sess?.role] || 'member/'; return;
    }
    const matchedRole = ROLES.find((r) => email.toLowerCase().includes(r.code))?.code || 'member';
    setSandboxSession(matchedRole, { email, name: email.split('@')[0] });
    window.location.href = roleRoutes[matchedRole] || 'member/';
  };
  document.getElementById('otpLoginBtn').onclick = async () => {
    const email = document.getElementById('loginEmail').value.trim();
    if (!email) { showToast('Enter your email address first.', 'warning'); return; }
    const sb = await getSupabase();
    if (!sb) { showToast('Email OTP requires live Supabase Auth configuration in config/env.js.', 'warning'); return; }
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin + '/member/' } });
    if (error) showToast(error.message, 'error'); else showToast('One-time login link sent to ' + email, 'success');
  };
}
const regForm = document.getElementById('registerForm');
if (regForm) {
  const typeSel = document.getElementById('regAccountType'), gymWrap = document.getElementById('gymNameWrap');
  typeSel.onchange = () => gymWrap.classList.toggle('hidden', typeSel.value !== 'gym_admin');
  regForm.onsubmit = async (e) => {
    e.preventDefault();
    const type = typeSel.value, fullName = document.getElementById('regFullName').value.trim(), phone = document.getElementById('regPhone').value.trim(), email = document.getElementById('regEmail').value.trim(), password = document.getElementById('regPass').value, gymName = document.getElementById('regGymName').value.trim();
    const sb = await getSupabase();
    if (sb) {
      const { error } = await sb.auth.signUp({ email, password, options: { data: { full_name: fullName, phone, requested_role: type, gym_name: gymName } } });
      if (error) { showToast(error.message, 'error'); return; }
      showToast('Verification email sent! Please confirm your inbox.', 'success'); return;
    }
    if (type === 'gym_admin') {
      mutateSandbox((db) => { db.gyms.unshift({ id: 'gym-' + Date.now(), slug: (gymName || 'newgym').toLowerCase().replace(/[^a-z0-9]+/g, '-'), name: gymName || `${fullName}'s Gym`, owner: fullName, email, city: 'Pending', plan: 'Starter Gym', status: 'pending', trial_ends_at: todayISO(), ai_tokens_used: 0, ai_token_limit: 50000, storage_used_mb: 10, storage_limit_mb: 2048, monthly_fee: 1999 }); });
      setSandboxSession('gym_admin', { name: fullName, email }); showToast('Gym tenant submitted for Super Admin approval!', 'success');
      setTimeout(() => { window.location.href = 'gym-admin/'; }, 700);
    } else {
      const mem = mutateSandbox((db) => {
        const code = 'GYM' + String(db.members.length + 1).padStart(3, '0');
        const m = { id: 'mem-' + Date.now(), gym_id: 'gym-1', branch_id: 'br-1', member_code: code, full_name: fullName, email, phone, goal: 'General Fitness', health_consent: true, referral_code: 'REF-' + code, loyalty_points: 100, status: 'active' };
        db.members.unshift(m); return m;
      });
      setSandboxSession('member', { name: fullName, email, member_id: mem.id }); window.location.href = 'member/';
    }
  };
}
const forgotForm = document.getElementById('forgotForm');
if (forgotForm) {
  forgotForm.onsubmit = async (e) => {
    e.preventDefault();
    const email = document.getElementById('forgotEmail').value.trim(), sb = await getSupabase();
    if (!sb) { showToast('Password recovery emails require live Supabase Auth configuration.', 'warning'); return; }
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + '/login.html' });
    if (error) showToast(error.message, 'error'); else showToast('Recovery email sent to ' + email, 'success');
  };
}
