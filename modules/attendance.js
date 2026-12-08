/**
 * GYM 360 — Attendance Management, Peak-Hour Heatmap, Occupancy & Biometric Adapter
 */
import { esc, exportCSV, showToast, todayISO } from '../assets/js/export-utils.js';
import { mountChart } from '../components/app-shell.js';
import { checkInMember, filterTenantRows, mutateSandbox } from './api.js';

export function renderAttendance({ viewEl, db, session, branchFilter, refresh }) {
  const today = todayISO();
  const records = filterTenantRows(db.attendance, session, branchFilter);
  const branches = filterTenantRows(db.branches, session, '');
  const staff = filterTenantRows(db.staff, session, branchFilter);
  const activeBranchCap = (branchFilter ? branches.find((b) => b.id === branchFilter)?.capacity : branches.reduce((a, b) => a + Number(b.capacity || 0), 0)) || 120;
  const currentlyInside = records.filter((r) => r.date === today && r.status === 'checked_in' && !r.check_out).length;
  const occupancyPct = Math.min(100, Math.round((currentlyInside / activeBranchCap) * 100));

  viewEl.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card"><small>Live Gym Occupancy</small><strong>${currentlyInside} / ${activeBranchCap}</strong><small>${occupancyPct}% floor utilization</small></div>
      <div class="kpi-card"><small>Today's Check-Ins</small><strong>${records.filter((r) => r.date === today && r.status !== 'denied').length}</strong><small>Duplicate &amp; expired guards active</small></div>
      <div class="kpi-card"><small>Denied Entries</small><strong>${records.filter((r) => r.status === 'denied').length}</strong><small>Expired or inactive members</small></div>
      <div class="kpi-card"><small>Biometric Device</small><strong>Configurable</strong><small>Webhook / ZKTeco / eSSL Ready</small></div>
    </div>

    <div class="split-grid">
      <div class="panel-card">
        <h3 style="margin-top:0">Member &amp; QR Check-In / Check-Out Desk</h3>
        <form id="checkInForm" style="display:flex;gap:10px;flex-wrap:wrap">
          <input class="ctrl" id="attIdent" required placeholder="Member ID (GYM001), Phone, or QR token" style="flex:1;min-width:200px">
          <select class="ctrl" id="attMethod">
            <option value="qr">QR Scan</option>
            <option value="member_code">Member ID</option>
            <option value="phone">Mobile Number</option>
            <option value="manual">Manual Desk</option>
          </select>
          <button class="btn-primary" type="submit">Verify &amp; Check In</button>
        </form>
        <div id="checkInStatus" style="margin-top:12px"></div>

        <hr style="border-color:var(--border);margin:18px 0">
        <h4 style="margin:0 0 10px">Staff / Trainer Attendance &amp; Biometric Simulator</h4>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <select class="ctrl" id="staffAttSelect">${staff.map((s) => `<option value="${esc(s.id)}">${esc(s.employee_code)} — ${esc(s.full_name)}</option>`).join('')}</select>
          <button class="btn-ghost" id="staffCheckInBtn">Log Staff Check-In</button>
          <button class="btn-ghost" id="bioCfgBtn">Configure Biometric API</button>
        </div>
      </div>

      <div class="panel-card">
        <h3 style="margin-top:0">Peak-Hour Crowd Distribution</h3>
        <div class="chart-box"><canvas id="peakHourChart"></canvas></div>
      </div>
    </div>

    <div class="panel-card">
      <h3 style="margin-top:0">Hourly Attendance Heatmap (5 AM – 10 PM)</h3>
      <div class="heatmap-grid" id="attHeatmap"></div>
    </div>

    <div class="panel-card">
      <div class="toolbar">
        <h3 style="margin:0">Attendance History</h3>
        <button class="btn-ghost" id="expAttCsv">Export CSV</button>
      </div>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Name</th><th>Type / Code</th><th>Method</th><th>Date</th><th>In</th><th>Out</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>${records.map((r) => `
          <tr>
            <td><strong>${esc(r.name)}</strong></td>
            <td>${esc(r.subject_type)} · ${esc(r.code)}</td>
            <td>${esc(r.method)}</td>
            <td>${esc(r.date)}</td>
            <td>${esc(r.check_in)}</td>
            <td>${esc(r.check_out || '—')}</td>
            <td><span class="badge ${r.status === 'denied' ? 'danger' : r.status === 'checked_in' ? 'success' : 'info'}">${esc(r.status)}</span>${r.denial_reason ? `<br><small class="muted">${esc(r.denial_reason)}</small>` : ''}</td>
            <td>${r.status === 'checked_in' && !r.check_out ? `<button class="btn-ghost" data-checkout="${esc(r.id)}">Check Out</button>` : '—'}</td>
          </tr>`).join('')}</tbody>
      </table></div>
    </div>
  `;

  const hours = [5, 6, 7, 8, 9, 10, 16, 17, 18, 19, 20, 21];
  const counts = hours.map((h) => records.filter((r) => Number(r.hour) === h && r.status !== 'denied').length);
  document.getElementById('attHeatmap').innerHTML = hours.map((h, i) => {
    const c = counts[i];
    const bg = c === 0 ? 'var(--panel-2)' : c === 1 ? 'rgba(181,246,91,0.22)' : 'rgba(181,246,91,0.52)';
    return `<div class="heat-cell" style="background:${bg}">${h}:00<br><strong>${c}</strong></div>`;
  }).join('');

  mountChart('peakHourChart', {
    type: 'line',
    data: { labels: hours.map((h) => `${h}:00`), datasets: [{ label: 'Check-ins', data: counts, borderColor: '#b5f65b', backgroundColor: 'rgba(181,246,91,0.18)', fill: true, tension: 0.35 }] },
    options: { responsive: true, maintainAspectRatio: false }
  });

  document.getElementById('checkInForm').onsubmit = async (e) => {
    e.preventDefault();
    const res = await checkInMember({
      gymId: session.gym_id || 'gym-1',
      branchId: branchFilter || 'br-1',
      identifier: document.getElementById('attIdent').value,
      method: document.getElementById('attMethod').value
    });
    const st = document.getElementById('checkInStatus');
    if (res.allowed) {
      st.innerHTML = `<span class="badge success">✓ Access Allowed: ${esc(res.member_name)} (${esc(res.plan)}, expires ${esc(res.expires_on)})</span>`;
      showToast(`Checked in ${res.member_name}`, 'success');
    } else {
      st.innerHTML = `<span class="badge danger">✕ ${esc(res.reason)}</span>`;
      showToast(res.reason, 'error');
    }
    setTimeout(refresh, 400);
  };

  document.getElementById('staffCheckInBtn').onclick = () => {
    const sid = document.getElementById('staffAttSelect').value;
    const s = staff.find((x) => x.id === sid);
    if (!s) return;
    mutateSandbox((d) => d.attendance.unshift({
      id: 'att-' + Date.now(), gym_id: s.gym_id, branch_id: s.branch_id, subject_type: 'staff',
      subject_id: s.id, name: s.full_name, code: s.employee_code, method: 'biometric',
      date: today, check_in: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      check_out: null, status: 'checked_in', hour: new Date().getHours()
    }));
    showToast(`Staff attendance recorded for ${s.full_name}`, 'success');
    refresh();
  };

  document.getElementById('bioCfgBtn').onclick = () => {
    showToast('Biometric Adapter: Configure BIOMETRIC_API_URL & BIOMETRIC_API_TOKEN in Supabase Secrets (.env.example).');
  };

  viewEl.querySelectorAll('[data-checkout]').forEach((b) => b.onclick = () => {
    mutateSandbox((d) => {
      const a = d.attendance.find((x) => x.id === b.dataset.checkout);
      if (a) {
        a.check_out = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        a.status = 'checked_out';
      }
    });
    showToast('Checked out.', 'success');
    refresh();
  });

  document.getElementById('expAttCsv').onclick = () => exportCSV('attendance', ['Name', 'Code', 'Type', 'Method', 'Date', 'In', 'Out', 'Status'], records.map((r) => [r.name, r.code, r.subject_type, r.method, r.date, r.check_in, r.check_out || '', r.status]));
}
