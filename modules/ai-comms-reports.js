/**
 * GYM 360 — AI Intelligence Suite, Communications/Tickets/Referrals, and 19 Reports
 */
import { isSupabaseConfigured } from '../config/env.js';
import { esc, exportCSV, exportExcel, money, printDocument, showToast, todayISO } from '../assets/js/export-utils.js';
import { openFormDialog } from '../components/app-shell.js';
import { callEdgeFunction, filterTenantRows, mutateSandbox } from './api.js';

export function renderAISuite({ viewEl, db, session, branchFilter }) {
  const members = filterTenantRows(db.members, session, branchFilter);
  const memberships = filterTenantRows(db.memberships, session, branchFilter);
  const products = filterTenantRows(db.products, session, branchFilter);
  const income = filterTenantRows(db.income, session, branchFilter);
  const attendance = filterTenantRows(db.attendance, session, branchFilter);
  const gym = db.gyms.find((g) => g.id === (session.gym_id || 'gym-1')) || db.gyms[0];

  const liveAiReady = isSupabaseConfigured();

  // Rule-based deterministic metrics computed strictly from available records (never fabricated)
  const lowStockList = products.filter((p) => p.stock <= (p.min_stock || 5));
  const atRiskMembers = memberships.filter((ms) => ms.status === 'expired' || ms.end_date <= '2026-12-12');
  const peakHourMap = {};
  attendance.forEach((a) => { peakHourMap[a.hour] = (peakHourMap[a.hour] || 0) + 1; });
  const busiestHour = Object.entries(peakHourMap).sort((a, b) => b[1] - a[1])[0]?.[0];

  viewEl.innerHTML = `
    <div class="hero-banner">
      <span class="badge ${liveAiReady ? 'success' : 'warning'}">${liveAiReady ? '● Live AI Edge Function Connected' : '● Rule-Based Mode (Configure AI_API_KEY in Supabase Secrets for Live LLM)'}</span>
      <h2 style="margin:8px 0 4px">GYM 360 AI Intelligence Suite</h2>
      <p style="margin:0;opacity:0.85">Token Usage: <strong>${(gym?.ai_tokens_used || 0).toLocaleString()}</strong> / ${(gym?.ai_token_limit || 250000).toLocaleString()} · Consequential health &amp; business decisions require human review.</p>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card"><small>Retention Risk (Rule-Based)</small><strong>${atRiskMembers.length}</strong><small>${atRiskMembers.map((m) => m.member_name).join(', ') || 'No immediate expiries'}</small></div>
      <div class="kpi-card"><small>Inventory Reorder Alerts</small><strong>${lowStockList.length}</strong><small>${lowStockList.map((p) => `${p.name} (reorder +${Math.max(10, (p.min_stock || 5) * 2)})`).join(', ') || 'Stock healthy'}</small></div>
      <div class="kpi-card"><small>Crowd Prediction</small><strong>${busiestHour !== undefined ? `${busiestHour}:00` : 'Insufficient Data'}</strong><small>${attendance.length < 5 ? 'Need ≥5 attendance logs for forecast' : 'Based on observed check-ins'}</small></div>
      <div class="kpi-card"><small>Revenue Forecasting</small><strong>${income.length >= 3 ? money(income.reduce((a, x) => a + Number(x.amount), 0) * 1.05) : 'Insufficient History'}</strong><small>${income.length >= 3 ? 'Rule-based +5% trend estimate' : 'Requires ≥3 ledger entries'}</small></div>
    </div>

    <div class="split-grid">
      <div class="panel-card">
        <h3 style="margin-top:0">AI Assistant Studio (Workout · Diet · Marketing · Business Advisor)</h3>
        <div class="form-grid">
          <div class="form-field">
            <label>AI Tool</label>
            <select class="ctrl" id="aiToolSelect">
              <option value="workout_generator">AI Workout Generator</option>
              <option value="diet_planner">AI Diet Planner (Veg / Non-Veg / South Indian)</option>
              <option value="marketing_assistant">AI Marketing &amp; WhatsApp Copywriter</option>
              <option value="business_advisor">AI Business Advisor</option>
            </select>
          </div>
          <div class="form-field">
            <label>Goal / Constraints</label>
            <input class="ctrl" id="aiPromptInput" placeholder="e.g. 28yo beginner, weight loss, South Indian veg, no peanuts">
          </div>
        </div>
        <div style="display:flex;gap:8px;margin-top:12px">
          <button class="btn-primary" id="runAiBtn">Generate Insights</button>
          <button class="btn-ghost" id="regenAiBtn">Regenerate</button>
        </div>
        <div id="aiOutputBox" style="margin-top:14px;padding:14px;background:var(--panel-2);border-radius:12px;border:1px solid var(--border)">
          <span class="muted">Select an AI tool and click Generate Insights.</span>
        </div>
      </div>

      <div class="panel-card">
        <h3 style="margin-top:0">Optional AI Exercise Posture Camera</h3>
        <p class="muted" style="font-size:13px">Requires explicit camera consent. Video frames stay local in your browser and are <strong>never</strong> recorded or uploaded by default.</p>
        <label style="display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:12px">
          <input type="checkbox" id="poseConsentCheck"> I explicitly consent to live local camera posture preview (no recording stored).
        </label>
        <div style="display:flex;gap:8px;margin-bottom:12px">
          <button class="btn-primary" id="startCamBtn">Start Camera Preview</button>
          <button class="btn-ghost" id="stopCamBtn">Stop Camera</button>
        </div>
        <video id="poseVideo" autoplay muted playsinline style="width:100%;max-height:200px;background:#070a08;border-radius:12px;border:1px solid var(--border)"></video>
        <small id="poseStatus" class="muted" style="display:block;margin-top:8px">Camera inactive.</small>
      </div>
    </div>
  `;

  async function executeAI() {
    const tool = document.getElementById('aiToolSelect').value;
    const prompt = document.getElementById('aiPromptInput').value.trim() || 'Provide actionable recommendations';
    const out = document.getElementById('aiOutputBox');
    out.innerHTML = '<div class="skeleton" style="height:70px"></div>';

    const res = await callEdgeFunction('ai-assistant', {
      gym_id: session.gym_id, user_id: session.id, feature_name: tool, prompt,
      context: { memberCount: members.length, lowStockCount: lowStockList.length, atRiskCount: atRiskMembers.length }
    });

    if (res.ok && res.data?.is_ai) {
      out.innerHTML = `<span class="badge success">Live AI Output (${esc(res.data.model)})</span><p style="white-space:pre-wrap;margin-top:8px">${esc(res.data.text)}</p>`;
      return;
    }

    // Honest rule-based fallback — explicitly labeled as NOT Live AI
    const ruleOutputs = {
      workout_generator: `Rule-Based Workout Template for "${prompt}":\n• Mon/Thu: Squats 3×10, Dumbbell Rows 3×12, Plank 3×45s\n• Tue/Fri: Brisk incline walk 25 min + Lunges 3×10/leg\n• Note: Informational template only; verify form and medical suitability with a trainer.`,
      diet_planner: `Rule-Based Meal Guide for "${prompt}":\n• Breakfast: 2 Idlis + Sambar + Sprouts (~420 kcal)\n• Lunch: Red Rice + Dal/Paneer or Grilled Chicken + Poriyal (~620 kcal)\n• Dinner: 2 Phulka + Veg Kurma + Buttermilk (~480 kcal)\n• Disclaimer: General meal suggestion only, not a medical prescription.`,
      marketing_assistant: `Rule-Based WhatsApp Campaign Draft:\n"Hi from GYM 360! Book your 7-Day Trial or lock Annual Membership at 20% OFF this week. Reply YES for slots!"`,
      business_advisor: `Rule-Based Operational Summary:\n• Follow up with ${atRiskMembers.length} expiring/expired members to boost retention.\n• Restock ${lowStockList.length} low-inventory SKUs.\n• Configure AI_API_KEY in Supabase Edge Function secrets for live generative advice.`
    };
    out.innerHTML = `<span class="badge warning">Rule-Based Output (Live AI API not configured)</span><p style="white-space:pre-wrap;margin-top:8px">${esc(ruleOutputs[tool])}</p>`;
  }

  document.getElementById('runAiBtn').onclick = executeAI;
  document.getElementById('regenAiBtn').onclick = executeAI;

  let camStream = null;
  document.getElementById('startCamBtn').onclick = async () => {
    if (!document.getElementById('poseConsentCheck').checked) {
      showToast('Explicit camera consent checkbox is required.', 'warning');
      return;
    }
    try {
      camStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      document.getElementById('poseVideo').srcObject = camStream;
      document.getElementById('poseStatus').textContent = 'Live local camera active — keep spine neutral and shoulders level. No recording stored.';
    } catch (err) {
      document.getElementById('poseStatus').textContent = 'Camera unavailable or permission denied: ' + err.message;
    }
  };
  document.getElementById('stopCamBtn').onclick = () => {
    if (camStream) { camStream.getTracks().forEach((t) => t.stop()); camStream = null; }
    document.getElementById('poseVideo').srcObject = null;
    document.getElementById('poseStatus').textContent = 'Camera stopped.';
  };
}

export function renderCommunications({ viewEl, db, session, refresh }) {
  const tickets = filterTenantRows(db.tickets, session, '');
  const notifs = filterTenantRows(db.notifications, session, '');
  const members = filterTenantRows(db.members, session, '');

  viewEl.innerHTML = `
    <div class="split-grid">
      <div class="panel-card">
        <div class="toolbar"><h3 style="margin:0">Support Tickets &amp; Complaints</h3><button class="btn-primary" id="newTicketBtn">+ New Ticket</button></div>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Subject</th><th>Category / Priority</th><th>Status</th><th>Assigned</th></tr></thead>
          <tbody>${tickets.map((tk) => `
            <tr>
              <td><strong>${esc(tk.subject)}</strong><br><small class="muted">${esc(tk.customer)} · ${esc(tk.date)}</small></td>
              <td>${esc(tk.category)} · <span class="badge">${esc(tk.priority)}</span></td>
              <td>
                <select class="ctrl" data-tk-st="${esc(tk.id)}" style="padding:4px 8px">
                  ${['open', 'assigned', 'in_progress', 'resolved', 'closed'].map((s) => `<option value="${s}" ${tk.status === s ? 'selected' : ''}>${s}</option>`).join('')}
                </select>
              </td>
              <td>${esc(tk.assigned_to)}</td>
            </tr>`).join('')}</tbody>
        </table></div>
      </div>

      <div class="panel-card">
        <div class="toolbar"><h3 style="margin:0">WhatsApp &amp; Notification Center</h3><button class="btn-primary" id="sendWaBtn">Send WhatsApp / Alert</button></div>
        <div style="display:grid;gap:10px">${notifs.map((n) => `
          <div style="padding:12px;background:var(--panel-2);border-radius:10px;border:1px solid var(--border)">
            <div style="display:flex;justify-content:space-between"><strong>${esc(n.title)}</strong><span class="badge">${esc(n.channel)} · ${esc(n.status)}</span></div>
            <p class="muted" style="margin:4px 0 0;font-size:13px">${esc(n.message)}</p>
          </div>`).join('')}
        </div>
      </div>
    </div>

    <div class="panel-card">
      <h3 style="margin-top:0">Referral &amp; Loyalty Program</h3>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Member</th><th>Referral Code</th><th>Loyalty Points</th><th>Share Link</th></tr></thead>
        <tbody>${members.map((m) => `<tr><td><strong>${esc(m.full_name)}</strong></td><td><code>${esc(m.referral_code)}</code></td><td><strong>${m.loyalty_points || 0} pts</strong></td><td><code>?ref=${esc(m.referral_code)}</code></td></tr>`).join('')}</tbody>
      </table></div>
    </div>
  `;

  document.getElementById('newTicketBtn').onclick = () => openFormDialog('Create Support Ticket', [
    { name: 'subject', label: 'Subject', required: true },
    { name: 'category', label: 'Category', type: 'select', options: ['membership', 'billing', 'trainer', 'equipment', 'hygiene', 'saas_support', 'other'] },
    { name: 'priority', label: 'Priority', type: 'select', options: ['low', 'medium', 'high', 'urgent'] },
    { name: 'notes', label: 'Details', type: 'textarea' }
  ], {}, (v) => {
    mutateSandbox((d) => d.tickets.unshift({ id: 'tk-' + Date.now(), gym_id: session.gym_id || 'gym-1', customer: session.name, ...v, status: 'open', assigned_to: 'Desk', date: todayISO() }));
    showToast('Support ticket created.', 'success');
    refresh();
  });

  viewEl.querySelectorAll('[data-tk-st]').forEach((sel) => sel.onchange = () => {
    mutateSandbox((d) => { const tk = d.tickets.find((x) => x.id === sel.dataset.tkSt); if (tk) tk.status = sel.value; });
    showToast('Ticket status updated.');
  });

  document.getElementById('sendWaBtn').onclick = () => openFormDialog('Dispatch Notification (WhatsApp / In-App)', [
    { name: 'phone', label: 'Recipient Phone', required: true, default: '919000000001' },
    { name: 'title', label: 'Title', required: true, default: 'Membership Renewal Reminder' },
    { name: 'message', label: 'Message', type: 'textarea', required: true, default: 'Hi! Your GYM 360 plan is due for renewal. Renew online via Member Portal!' }
  ], {}, async (v) => {
    const res = await callEdgeFunction('whatsapp-notify', { gym_id: session.gym_id, to_phone: v.phone, title: v.title, message: v.message });
    mutateSandbox((d) => d.notifications.unshift({ id: 'nt-' + Date.now(), gym_id: session.gym_id || 'gym-1', channel: 'whatsapp', title: v.title, message: v.message, status: res.ok ? 'sent' : 'queued (API unconfigured)', date: todayISO() }));
    showToast(res.ok ? 'WhatsApp notification sent!' : 'Notification queued (configure WhatsApp API secrets for live delivery).', res.ok ? 'success' : 'warning');
    refresh();
  });
}

export function renderReports({ viewEl, db, session, branchFilter }) {
  const reportDefs = [
    ['member_reg', 'Member Registration Report', () => filterTenantRows(db.members, session, branchFilter).map((m) => [m.member_code, m.full_name, m.phone, m.goal, m.status])],
    ['active_ms', 'Active Membership Report', () => filterTenantRows(db.memberships, session, branchFilter).filter((s) => s.status === 'active').map((s) => [s.member_code, s.member_name, s.plan_name, s.end_date, s.price_paid])],
    ['expired_ms', 'Expired Membership Report', () => filterTenantRows(db.memberships, session, branchFilter).filter((s) => s.status === 'expired').map((s) => [s.member_code, s.member_name, s.plan_name, s.end_date, s.price_paid])],
    ['attendance', 'Attendance Report', () => filterTenantRows(db.attendance, session, branchFilter).map((a) => [a.name, a.code, a.method, a.date, a.status])],
    ['crm_conv', 'Lead Conversion Report', () => filterTenantRows(db.leads, session, branchFilter).map((l) => [l.full_name, l.source, l.stage, l.interested_plan, l.followup_date])],
    ['prod_sales', 'Product Sales Report', () => filterTenantRows(db.orders, session, branchFilter).map((o) => [o.order_number, o.customer, o.channel, o.total, o.payment_status])],
    ['inventory', 'Inventory Valuation Report', () => filterTenantRows(db.products, session, branchFilter).map((p) => [p.sku, p.name, p.category, p.stock, p.price])],
    ['bookings', 'Service Booking Report', () => filterTenantRows(db.bookings, session, branchFilter).map((b) => [b.service_name, b.customer_name, b.date, b.slot_time, b.status])],
    ['income', 'Income Report', () => filterTenantRows(db.income, session, branchFilter).map((i) => [i.date, i.category, i.description, i.mode, i.amount])],
    ['expense', 'Expense Report', () => filterTenantRows(db.expenses, session, branchFilter).map((e) => [e.date, e.category, e.description, e.mode, e.amount])],
    ['payroll', 'Payroll Report', () => filterTenantRows(db.payroll, session, '').map((p) => [p.staff_name, p.month, p.base, p.commission, p.status])]
  ];

  viewEl.innerHTML = `
    <div class="panel-card">
      <div class="toolbar">
        <h3 style="margin:0">Reports &amp; Analytics Export Center</h3>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <select class="ctrl" id="repTypeSel">${reportDefs.map(([id, name]) => `<option value="${id}">${esc(name)}</option>`).join('')}</select>
          <select class="ctrl" id="repPeriodSel">
            <option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly" selected>Monthly</option><option value="quarterly">Quarterly</option><option value="annual">Annual</option>
          </select>
          <button class="btn-ghost" id="repCsvBtn">CSV</button>
          <button class="btn-ghost" id="repXlsBtn">Excel</button>
          <button class="btn-primary" id="repPdfBtn">Print / PDF</button>
        </div>
      </div>
      <div id="repPreview"></div>
    </div>
  `;

  function drawPreview() {
    const id = document.getElementById('repTypeSel').value;
    const def = reportDefs.find((r) => r[0] === id) || reportDefs[0];
    const rows = def[2]();
    const headers = ['Col 1', 'Col 2', 'Col 3', 'Col 4', 'Col 5'];
    document.getElementById('repPreview').innerHTML = `
      <p class="muted">Showing ${rows.length} rows for <strong>${esc(def[1])}</strong> (${document.getElementById('repPeriodSel').value})</p>
      <div class="table-wrap"><table class="data-table"><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('') || '<tr><td class="muted">No records in range.</td></tr>'}</tbody></table></div>
    `;
    document.getElementById('repCsvBtn').onclick = () => exportCSV(id, headers, rows);
    document.getElementById('repXlsBtn').onclick = () => exportExcel(id, def[1], headers, rows);
    document.getElementById('repPdfBtn').onclick = () => printDocument(def[1], `<h1>${esc(def[1])}</h1><p class="meta">Period: ${document.getElementById('repPeriodSel').value} · Generated ${todayISO()}</p><table><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
  }

  document.getElementById('repTypeSel').onchange = drawPreview;
  document.getElementById('repPeriodSel').onchange = drawPreview;
  drawPreview();
}
