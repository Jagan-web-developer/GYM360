/**
 * GYM 360 — CRM & 7-Stage Lead Pipeline + 1-Click Member Conversion
 */
import { esc, exportCSV, showToast, todayISO } from '../assets/js/export-utils.js';
import { mountChart, openFormDialog } from '../components/app-shell.js';
import { convertLeadToMember, filterTenantRows, mutateSandbox } from './api.js';

const STAGES = ['new', 'contacted', 'follow_up', 'trial_booked', 'interested', 'converted', 'lost'];

export function renderCRM({ viewEl, db, session, branchFilter, refresh }) {
  const leads = filterTenantRows(db.leads, session, branchFilter);
  const convertedCount = leads.filter((l) => l.stage === 'converted').length;
  const convRate = leads.length ? Math.round((convertedCount / leads.length) * 100) : 0;

  viewEl.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card"><small>Total Leads</small><strong>${leads.length}</strong><small>Website, Walk-in, WhatsApp, Social</small></div>
      <div class="kpi-card"><small>Trials Booked</small><strong>${leads.filter((l) => l.stage === 'trial_booked').length}</strong><small>Active prospects</small></div>
      <div class="kpi-card"><small>Converted</small><strong>${convertedCount}</strong><small>${convRate}% conversion rate</small></div>
      <div class="kpi-card"><small>Follow-ups Due</small><strong>${leads.filter((l) => !['converted', 'lost'].includes(l.stage)).length}</strong><small>Open pipeline</small></div>
    </div>

    <div class="panel-card">
      <div class="toolbar">
        <h3 style="margin:0">Lead Conversion Pipeline (New → Contacted → Follow-up → Trial → Interested → Converted → Lost)</h3>
        <div style="display:flex;gap:8px">
          <button class="btn-ghost" id="expCrmCsv">Export CSV</button>
          <button class="btn-primary" id="addLeadBtn">+ Add Lead</button>
        </div>
      </div>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Lead</th><th>Source</th><th>Interested Plan</th><th>Follow-up</th><th>Assigned</th><th>Stage</th><th>Notes</th><th>Actions</th></tr></thead>
        <tbody>${leads.map((l) => `
          <tr>
            <td><strong>${esc(l.full_name)}</strong><br><small class="muted">${esc(l.phone)} · ${esc(l.email)}</small></td>
            <td><span class="badge">${esc(l.source)}</span></td>
            <td>${esc(l.interested_plan)}</td>
            <td>${esc(l.followup_date || '—')}</td>
            <td>${esc(l.assigned_to || 'Unassigned')}</td>
            <td>
              <select class="ctrl" data-stage-lead="${esc(l.id)}" style="padding:5px 8px">
                ${STAGES.map((st) => `<option value="${st}" ${l.stage === st ? 'selected' : ''}>${st}</option>`).join('')}
              </select>
            </td>
            <td>${esc(l.notes)}</td>
            <td>
              ${l.stage !== 'converted' ? `<button class="btn-primary" data-convert="${esc(l.id)}" style="padding:6px 10px;font-size:12px">Convert → Member</button>` : '<span class="badge success">Converted</span>'}
            </td>
          </tr>`).join('')}</tbody>
      </table></div>
    </div>

    <div class="panel-card">
      <h3 style="margin-top:0">Lead Source Analytics</h3>
      <div class="chart-box"><canvas id="crmSourceChart"></canvas></div>
    </div>
  `;

  const sources = ['website', 'walk_in', 'phone', 'social_media', 'whatsapp', 'trial'];
  mountChart('crmSourceChart', {
    type: 'bar',
    data: { labels: sources, datasets: [{ label: 'Leads', data: sources.map((s) => leads.filter((l) => l.source === s).length), backgroundColor: '#b5f65b', borderRadius: 8 }] },
    options: { responsive: true, maintainAspectRatio: false }
  });

  document.getElementById('addLeadBtn').onclick = () => openFormDialog('Add Enquiry / Lead', [
    { name: 'full_name', label: 'Full Name', required: true },
    { name: 'phone', label: 'Phone', required: true },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'source', label: 'Lead Source', type: 'select', options: sources },
    { name: 'interested_plan', label: 'Interested Plan', default: 'Pro' },
    { name: 'followup_date', label: 'Next Follow-up', type: 'date', default: todayISO() },
    { name: 'notes', label: 'Notes', type: 'textarea' }
  ], {}, (v) => {
    mutateSandbox((d) => d.leads.unshift({ id: 'ld-' + Date.now(), gym_id: session.gym_id || 'gym-1', branch_id: branchFilter || 'br-1', stage: 'new', assigned_to: session.name, ...v }));
    showToast('Lead added to pipeline.', 'success');
    refresh();
  });

  viewEl.querySelectorAll('[data-stage-lead]').forEach((sel) => sel.onchange = () => {
    mutateSandbox((d) => { const l = d.leads.find((x) => x.id === sel.dataset.stageLead); if (l) l.stage = sel.value; });
    showToast('Lead stage updated.');
    refresh();
  });

  viewEl.querySelectorAll('[data-convert]').forEach((btn) => btn.onclick = async () => {
    const res = await convertLeadToMember(btn.dataset.convert, session.gym_id || 'gym-1');
    showToast(res.reused ? `Linked to existing member ${res.member.member_code}` : `Converted to Member ${res.member.member_code} without duplicate entry!`, 'success');
    refresh();
  });

  document.getElementById('expCrmCsv').onclick = () => exportCSV('crm-leads', ['Name', 'Phone', 'Email', 'Source', 'Stage', 'Plan', 'Notes'], leads.map((l) => [l.full_name, l.phone, l.email, l.source, l.stage, l.interested_plan, l.notes]));
}
