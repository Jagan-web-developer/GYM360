/**
 * GYM 360 — Member Management & Membership Plans Lifecycle
 */
import { esc, exportCSV, generateQRSvg, money, showToast, todayISO } from '../assets/js/export-utils.js';
import { openFormDialog } from '../components/app-shell.js';
import { filterTenantRows, mutateSandbox } from './api.js';

export function renderMembers({ viewEl, db, session, branchFilter, refresh }) {
  let members = filterTenantRows(db.members, session, branchFilter);
  if (session.role === 'trainer') {
    members = members.filter((m) => m.trainer_id === session.trainer_id);
  }
  const trainers = filterTenantRows(db.trainers, session, '');
  const branches = filterTenantRows(db.branches, session, '');

  viewEl.innerHTML = `
    <div class="panel-card">
      <div class="toolbar">
        <input class="ctrl" id="memSearch" placeholder="Search ID, name, phone..." style="min-width:240px">
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn-ghost" id="exportMemCsv">Export CSV</button>
          <button class="btn-primary" id="addMemBtn">+ Register Member</button>
        </div>
      </div>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>ID</th><th>Member</th><th>Phone / Emergency</th><th>Trainer</th><th>Goal &amp; Consent</th><th>Family</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody id="memRows"></tbody>
      </table></div>
    </div>
  `;

  function drawRows(q = '') {
    const filtered = members.filter((m) => Object.values(m).join(' ').toLowerCase().includes(q.toLowerCase()));
    document.getElementById('memRows').innerHTML = filtered.map((m) => {
      const tr = trainers.find((t) => t.id === m.trainer_id);
      return `<tr>
        <td><strong>${esc(m.member_code)}</strong></td>
        <td><strong>${esc(m.full_name)}</strong><br><small class="muted">${esc(m.email)}</small></td>
        <td>${esc(m.phone)}<br><small class="muted">${esc(m.emergency_contact || '—')}</small></td>
        <td>${esc(tr?.full_name || 'Unassigned')}</td>
        <td>${esc(m.goal)}<br><small class="muted">${m.health_consent ? '✓ Health consent' : 'No consent'}</small></td>
        <td>${esc(m.family_group || '—')}</td>
        <td><span class="badge ${m.status === 'active' ? 'success' : 'warning'}">${esc(m.status)}</span></td>
        <td>
          <button class="btn-ghost" data-card="${esc(m.id)}">ID Card</button>
          <button class="btn-ghost" data-transfer="${esc(m.id)}">Transfer</button>
          <button class="btn-ghost" data-toggle="${esc(m.id)}">${m.status === 'active' ? 'Deactivate' : 'Activate'}</button>
        </td>
      </tr>`;
    }).join('') || '<tr><td colspan="8" class="muted">No members match filter.</td></tr>';

    viewEl.querySelectorAll('[data-card]').forEach((b) => b.onclick = () => {
      const m = members.find((x) => x.id === b.dataset.card);
      if (!m) return;
      const dlg = document.getElementById('appDialog');
      document.getElementById('appDialogTitle').textContent = `Digital Membership Card — ${m.full_name}`;
      document.getElementById('appDialogFields').innerHTML = `
        <div class="digital-id-card" style="grid-column:1/-1">
          <div>
            <span class="badge">${esc(m.status)}</span>
            <h3 style="margin:8px 0 4px">${esc(m.full_name)}</h3>
            <p style="margin:0">ID: <strong>${esc(m.member_code)}</strong> · Ref: ${esc(m.referral_code)}</p>
            <small class="muted">Points: ${m.loyalty_points || 0} · Goal: ${esc(m.goal)}</small>
          </div>
          ${generateQRSvg(`GYM360:${m.member_code}`, 110)}
        </div>`;
      dlg.showModal();
    });

    viewEl.querySelectorAll('[data-transfer]').forEach((b) => b.onclick = () => {
      const m = members.find((x) => x.id === b.dataset.transfer);
      openFormDialog(`Transfer Branch — ${m.full_name}`, [
        { name: 'branch_id', label: 'Target Branch', type: 'select', options: branches.map((br) => ({ value: br.id, label: br.name })) }
      ], { branch_id: m.branch_id }, (v) => {
        mutateSandbox((d) => { const x = d.members.find((k) => k.id === m.id); if (x) x.branch_id = v.branch_id; });
        showToast('Member transferred to selected branch.', 'success');
        refresh();
      });
    });

    viewEl.querySelectorAll('[data-toggle]').forEach((b) => b.onclick = () => {
      mutateSandbox((d) => {
        const x = d.members.find((k) => k.id === b.dataset.toggle);
        if (x) x.status = x.status === 'active' ? 'inactive' : 'active';
      });
      refresh();
    });
  }

  drawRows();
  document.getElementById('memSearch').oninput = (e) => drawRows(e.target.value);
  document.getElementById('exportMemCsv').onclick = () => exportCSV('members', ['Code', 'Name', 'Email', 'Phone', 'Goal', 'Status'], members.map((m) => [m.member_code, m.full_name, m.email, m.phone, m.goal, m.status]));
  document.getElementById('addMemBtn').onclick = () => openFormDialog('Register New Member', [
    { name: 'full_name', label: 'Full Name', required: true },
    { name: 'phone', label: 'Phone', required: true },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'emergency_contact', label: 'Emergency Contact' },
    { name: 'trainer_id', label: 'Assign Trainer', type: 'select', options: [{ value: '', label: 'Unassigned' }, ...trainers.map((t) => ({ value: t.id, label: t.full_name }))] },
    { name: 'goal', label: 'Fitness Goal', default: 'General Fitness' },
    { name: 'family_group', label: 'Family Group ID (optional)' },
    { name: 'health_notes', label: 'Health Notes (with consent)' },
    { name: 'health_consent', label: 'Explicit health information consent obtained', type: 'checkbox', default: true }
  ], {}, (v) => {
    mutateSandbox((d) => {
      const code = 'GYM' + String(d.members.length + 1).padStart(3, '0');
      d.members.unshift({
        id: 'mem-' + Date.now(), gym_id: session.gym_id || 'gym-1', branch_id: branchFilter || 'br-1',
        member_code: code, ...v, referral_code: 'REF-' + code, loyalty_points: 50, status: 'active'
      });
    });
    showToast('Member registered with unique QR code.', 'success');
    refresh();
  });
}

export function renderMemberships({ viewEl, db, session, branchFilter, refresh }) {
  const plans = filterTenantRows(db.membership_plans, session, '');
  const subs = filterTenantRows(db.memberships, session, branchFilter);
  const members = filterTenantRows(db.members, session, branchFilter);

  viewEl.innerHTML = `
    <div class="panel-card">
      <div class="toolbar"><h3 style="margin:0">Membership Plans Builder</h3><button class="btn-primary" id="addPlanBtn">+ Create Plan</button></div>
      <div class="kpi-grid">${plans.map((p) => `
        <div class="kpi-card">
          <span class="badge">${esc(p.plan_type)}</span>
          <h3 style="margin:8px 0 4px">${esc(p.name)}</h3>
          <strong>${money(p.price)}</strong>
          <small>${p.duration_days} days · GST ${p.gst_pct}%</small>
        </div>`).join('')}
      </div>
    </div>

    <div class="panel-card">
      <div class="toolbar"><h3 style="margin:0">Member Subscriptions (Renew / Freeze / Upgrade / Cancel)</h3><button class="btn-primary" id="assignSubBtn">+ Assign Membership</button></div>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Member</th><th>Plan</th><th>Period</th><th>Paid</th><th>Auto-Renew</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>${subs.map((s) => `
          <tr>
            <td><strong>${esc(s.member_name)}</strong> (${esc(s.member_code)})</td>
            <td>${esc(s.plan_name)} (${esc(s.plan_type)})</td>
            <td>${esc(s.start_date)} → ${esc(s.end_date)}</td>
            <td>${money(s.price_paid)}</td>
            <td>${s.auto_renew ? 'Authorized' : 'Manual'}</td>
            <td><span class="badge ${s.status === 'active' ? 'success' : s.status === 'frozen' ? 'info' : 'danger'}">${esc(s.status)}</span></td>
            <td>
              <button class="btn-ghost" data-renew="${esc(s.id)}">Renew</button>
              <button class="btn-ghost" data-freeze="${esc(s.id)}">${s.status === 'frozen' ? 'Resume' : 'Freeze'}</button>
              <button class="btn-danger" data-cancel-sub="${esc(s.id)}">Cancel</button>
            </td>
          </tr>`).join('')}</tbody>
      </table></div>
    </div>
  `;

  document.getElementById('addPlanBtn').onclick = () => openFormDialog('Create Membership Plan', [
    { name: 'name', label: 'Plan Name', required: true },
    { name: 'plan_type', label: 'Plan Type', type: 'select', options: ['daily', 'weekly', 'monthly', 'quarterly', 'half_yearly', 'annual', 'family', 'couple', 'student', 'corporate', 'personal_training', 'trial', 'custom'] },
    { name: 'duration_days', label: 'Duration (Days)', type: 'number', default: 30, required: true },
    { name: 'price', label: 'Price (₹)', type: 'number', required: true },
    { name: 'gst_pct', label: 'GST %', type: 'number', default: 18 },
    { name: 'benefits', label: 'Benefits (comma-separated)', default: 'Full gym access, Locker access' }
  ], {}, (v) => {
    mutateSandbox((d) => d.membership_plans.push({
      id: 'mp-' + Date.now(), gym_id: session.gym_id || 'gym-1', name: v.name, plan_type: v.plan_type,
      duration_days: Number(v.duration_days), price: Number(v.price), gst_pct: Number(v.gst_pct),
      benefits: String(v.benefits).split(',').map((x) => x.trim()).filter(Boolean), featured: false, active: true
    }));
    showToast('Custom membership plan created & synced to website.', 'success');
    refresh();
  });

  document.getElementById('assignSubBtn').onclick = () => openFormDialog('Assign Membership', [
    { name: 'member_id', label: 'Member', type: 'select', options: members.map((m) => ({ value: m.id, label: `${m.member_code} — ${m.full_name}` })) },
    { name: 'plan_id', label: 'Plan', type: 'select', options: plans.map((p) => ({ value: p.id, label: `${p.name} (${money(p.price)})` })) },
    { name: 'coupon', label: 'Coupon Code (optional, e.g. FIT20)' },
    { name: 'auto_renew', label: 'Customer authorized auto-renewal', type: 'checkbox' }
  ], {}, (v) => {
    mutateSandbox((d) => {
      const m = d.members.find((x) => x.id === v.member_id);
      const p = d.membership_plans.find((x) => x.id === v.plan_id);
      if (!m || !p) return;
      let price = Number(p.price);
      const cp = d.coupons.find((c) => c.code.toUpperCase() === String(v.coupon || '').trim().toUpperCase() && c.active);
      if (cp) price = Math.round(price * (1 - cp.discount_pct / 100));
      const end = new Date(); end.setDate(end.getDate() + Number(p.duration_days));
      d.memberships.unshift({ id: 'ms-' + Date.now(), gym_id: session.gym_id || 'gym-1', branch_id: m.branch_id, member_id: m.id, member_code: m.member_code, member_name: m.full_name, plan_name: p.name, plan_type: p.plan_type, start_date: todayISO(), end_date: end.toISOString().slice(0, 10), price_paid: price, auto_renew: v.auto_renew, status: 'active' });
      d.income.unshift({ id: 'inc-' + Date.now(), gym_id: session.gym_id || 'gym-1', branch_id: m.branch_id, category: 'membership', description: `${m.full_name} — ${p.name}`, amount: price, mode: 'upi', date: todayISO() });
      m.status = 'active';
    });
    showToast('Membership activated & billing updated.', 'success');
    refresh();
  });

  viewEl.querySelectorAll('[data-renew]').forEach((b) => b.onclick = () => {
    mutateSandbox((d) => {
      const s = d.memberships.find((x) => x.id === b.dataset.renew);
      if (!s) return;
      const dt = new Date(s.end_date > todayISO() ? s.end_date : todayISO());
      dt.setMonth(dt.getMonth() + 1);
      s.end_date = dt.toISOString().slice(0, 10);
      s.status = 'active';
      d.income.unshift({ id: 'inc-' + Date.now(), gym_id: s.gym_id, branch_id: s.branch_id, category: 'membership', description: `Renewal: ${s.member_name}`, amount: s.price_paid, mode: 'upi', date: todayISO() });
    });
    showToast('Membership renewed (+1 month).', 'success');
    refresh();
  });

  viewEl.querySelectorAll('[data-freeze]').forEach((b) => b.onclick = () => {
    mutateSandbox((d) => {
      const s = d.memberships.find((x) => x.id === b.dataset.freeze);
      if (s) s.status = s.status === 'frozen' ? 'active' : 'frozen';
    });
    showToast('Membership freeze state updated.');
    refresh();
  });

  viewEl.querySelectorAll('[data-cancel-sub]').forEach((b) => b.onclick = () => {
    mutateSandbox((d) => {
      const s = d.memberships.find((x) => x.id === b.dataset.cancelSub);
      if (s) s.status = 'cancelled';
    });
    showToast('Membership cancelled.', 'warning');
    refresh();
  });
}
