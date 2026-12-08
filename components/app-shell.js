import { isSupabaseConfigured } from '../config/env.js';
import { applyTheme, toggleTheme } from '../assets/js/theme.js';
import { getLang, setLang, t } from '../assets/js/i18n.js';
import { esc, showToast } from '../assets/js/export-utils.js';
import { initPWA } from '../assets/js/pwa.js';
import { clearSandboxSession, getActiveSession, getSupabase, setSandboxSession } from '../assets/js/supabase-client.js';
import { filterTenantRows, loadStore, subscribeRealtime } from '../modules/api.js';

const activeCharts = new Map();
export function destroyAllCharts() { activeCharts.forEach((ch) => { try { ch.destroy(); } catch {} }); activeCharts.clear(); }
export function mountChart(canvasId, config) {
  const el = document.getElementById(canvasId); if (!el || !window.Chart) return null;
  if (activeCharts.has(canvasId)) { try { activeCharts.get(canvasId).destroy(); } catch {} }
  const ch = new window.Chart(el.getContext('2d'), config); activeCharts.set(canvasId, ch); return ch;
}
export function openFormDialog(title, fields, initial = {}, onSubmit) {
  const dlg = document.getElementById('appDialog'), form = document.getElementById('appDialogForm');
  document.getElementById('appDialogTitle').textContent = title;
  document.getElementById('appDialogFields').innerHTML = fields.map((f) => {
    const val = initial[f.name] ?? f.default ?? '';
    if (f.type === 'select') return `<div class="form-field"><label>${esc(f.label)}</label><select class="ctrl" name="${esc(f.name)}" ${f.required ? 'required' : ''}>${(f.options || []).map((o) => { const ov = typeof o === 'object' ? o.value : o, ol = typeof o === 'object' ? o.label : o; return `<option value="${esc(ov)}" ${String(val) === String(ov) ? 'selected' : ''}>${esc(ol)}</option>`; }).join('')}</select></div>`;
    if (f.type === 'textarea') return `<div class="form-field" style="grid-column:1/-1"><label>${esc(f.label)}</label><textarea class="ctrl" name="${esc(f.name)}" rows="3">${esc(val)}</textarea></div>`;
    if (f.type === 'checkbox') return `<div class="form-field" style="grid-column:1/-1"><label style="display:flex;align-items:center;gap:8px;color:var(--text)"><input type="checkbox" name="${esc(f.name)}" ${val ? 'checked' : ''} style="width:auto"> ${esc(f.label)}</label></div>`;
    return `<div class="form-field"><label>${esc(f.label)}</label><input class="ctrl" name="${esc(f.name)}" type="${f.type || 'text'}" value="${esc(val)}" ${f.required ? 'required' : ''} ${f.min !== undefined ? `min="${f.min}"` : ''} ${f.step ? `step="${f.step}"` : ''} placeholder="${esc(f.placeholder || '')}"></div>`;
  }).join('');
  form.onsubmit = async (e) => {
    e.preventDefault(); const raw = Object.fromEntries(new FormData(form));
    fields.filter((f) => f.type === 'checkbox').forEach((f) => { raw[f.name] = form.querySelector(`[name="${f.name}"]`).checked; });
    await onSubmit(raw); dlg.close();
  };
  dlg.showModal();
}
export async function bootRoleDashboard({ requiredRole, roleTitleKey, navItems, renderView }) {
  applyTheme(); initPWA('../service-worker.js');
  let session = await getActiveSession();
  if (!session && !isSupabaseConfigured()) session = setSandboxSession(requiredRole);
  if (!session) { window.location.href = '../login.html'; return; }
  if (session.role !== requiredRole && session.role !== 'super_admin') {
    document.body.innerHTML = `<main style="max-width:520px;margin:80px auto;padding:28px;background:var(--panel);border:1px solid var(--border-strong);border-radius:18px;text-align:center"><h2>403 · Access Restricted</h2><p class="muted">Signed in as <strong>${esc(session.role)}</strong>. This portal requires <strong>${esc(requiredRole)}</strong> permissions.</p><div style="display:flex;gap:10px;justify-content:center;margin-top:18px"><a class="btn-primary" href="../login.html">Switch Account</a><a class="btn-ghost" href="../index.html">Customer Website</a></div></main>`;
    return;
  }
  let activePage = navItems[0].id, branchFilter = session.branch_id || '', dateRange = 'month';
  document.body.className = 'app-body';
  document.body.innerHTML = `
    <div class="toast-stack" id="toastStack" aria-live="polite"></div>
    <aside class="app-sidebar" id="appSidebar">
      <div class="brand-row"><div><h1 class="brand-logo">GYM<span>360</span></h1><small class="muted hide-on-collapse" style="font-size:10px;letter-spacing:1.4px">SAAS PLATFORM</small></div><button class="btn-ghost" id="collapseBtn" title="Toggle Sidebar" style="padding:6px 8px">⇄</button></div>
      <div class="role-chip hide-on-collapse"><span id="roleLabelChip">${esc(t(roleTitleKey, requiredRole))}</span><span>${isSupabaseConfigured() ? 'LIVE' : 'SANDBOX'}</span></div>
      <nav class="app-nav" id="appNav"></nav>
      <div class="sidebar-footer hide-on-collapse"><a href="../index.html" style="color:var(--primary);font-weight:700">← Customer Website</a><span id="sidebarUserEmail">${esc(session.email)}</span><button class="btn-ghost" id="logoutBtn" style="width:100%;justify-content:center">Sign Out</button></div>
    </aside>
    <main class="app-main">
      <header class="app-topbar">
        <div class="topbar-left"><button class="btn-ghost mobile-menu-btn" id="mobileSidebarBtn">☰</button><div><small class="muted" style="font-size:11px;text-transform:uppercase;letter-spacing:1px">${esc(session.name)}</small><h2 class="topbar-title" id="pageHeading">Overview</h2></div></div>
        <div class="topbar-right">
          <select class="ctrl" id="branchSelect" aria-label="Branch filter"></select>
          <select class="ctrl" id="dateSelect" aria-label="Date range"><option value="today">Today</option><option value="week">Last 7 Days</option><option value="month" selected>This Month</option><option value="all">All Time</option></select>
          <select class="ctrl" id="langCtrl" aria-label="Language"><option value="en">English</option><option value="ta">தமிழ்</option></select>
          <button class="btn-ghost" data-theme-toggle id="themeBtn">◐</button>
          <button class="btn-ghost" id="notifBellBtn">🔔 <span id="notifCount">0</span></button>
        </div>
      </header>
      <section id="appView"><div class="skeleton" style="height:180px"></div></section>
    </main>
    <dialog class="app-dialog" id="appDialog"><form id="appDialogForm"><h3 id="appDialogTitle" style="margin-top:0">Form</h3><div class="form-grid" id="appDialogFields"></div><div style="display:flex;justify-content:flex-end;gap:10px;margin-top:18px"><button type="button" class="btn-ghost" id="appDialogCancel">Cancel</button><button type="submit" class="btn-primary">Save</button></div></form></dialog>
  `;
  document.getElementById('appDialogCancel').onclick = () => document.getElementById('appDialog').close();
  document.getElementById('collapseBtn').onclick = () => document.body.classList.toggle('sidebar-collapsed');
  document.getElementById('mobileSidebarBtn').onclick = () => document.getElementById('appSidebar').classList.toggle('open');
  document.getElementById('themeBtn').onclick = () => toggleTheme();
  const langCtrl = document.getElementById('langCtrl'); langCtrl.value = getLang(); langCtrl.onchange = (e) => { setLang(e.target.value); render(); };
  document.getElementById('logoutBtn').onclick = async () => { const sb = await getSupabase(); if (sb) await sb.auth.signOut(); clearSandboxSession(); window.location.href = '../login.html'; };
  async function render() {
    destroyAllCharts(); const store = await loadStore(session), db = store.db, branchSel = document.getElementById('branchSelect');
    if (requiredRole === 'super_admin' || requiredRole === 'member') branchSel.classList.add('hidden');
    else {
      const branches = filterTenantRows(db.branches, session, '');
      branchSel.innerHTML = (!session.branch_id ? `<option value="">${esc(t('all_branches', 'All Branches'))}</option>` : '') + branches.map((b) => `<option value="${esc(b.id)}" ${branchFilter === b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('');
      if (session.branch_id) branchSel.disabled = true;
    }
    const notifs = filterTenantRows(db.notifications, session, branchFilter);
    document.getElementById('notifCount').textContent = String(notifs.length);
    document.getElementById('notifBellBtn').onclick = () => showToast(notifs[0] ? `${notifs[0].title}: ${notifs[0].message}` : 'No new notifications.');
    document.getElementById('roleLabelChip').textContent = t(roleTitleKey, requiredRole);
    const currentItem = navItems.find((n) => n.id === activePage) || navItems[0];
    document.getElementById('pageHeading').textContent = t(currentItem.labelKey, currentItem.label);
    document.getElementById('appNav').innerHTML = navItems.map((n) => `<button class="nav-item ${n.id === activePage ? 'active' : ''}" data-nav-id="${n.id}"><i data-lucide="${n.icon || 'layout-dashboard'}" style="width:17px;height:17px;flex-shrink:0"></i><span class="hide-on-collapse">${esc(t(n.labelKey, n.label))}</span></button>`).join('');
    document.querySelectorAll('[data-nav-id]').forEach((btn) => { btn.onclick = () => { activePage = btn.dataset.navId; document.getElementById('appSidebar').classList.remove('open'); render(); }; });
    await renderView({ page: activePage, viewEl: document.getElementById('appView'), store, db, session, branchFilter, dateRange, refresh: render, navigate: (p) => { activePage = p; render(); } });
    if (window.lucide) window.lucide.createIcons();
  }
  document.getElementById('branchSelect').onchange = (e) => { branchFilter = e.target.value; render(); };
  document.getElementById('dateSelect').onchange = (e) => { dateRange = e.target.value; render(); };
  await render(); subscribeRealtime(render);
}
