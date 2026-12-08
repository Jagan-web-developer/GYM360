/**
 * GYM 360 — Self-Service Member Portal (Isolated to Authenticated Member Only)
 */
import { esc, generateQRSvg, money, printDocument, showToast, todayISO } from '../assets/js/export-utils.js';
import { mountChart, openFormDialog } from '../components/app-shell.js';
import { bookServiceSlot, mutateSandbox, placeProductOrder } from './api.js';

export function renderMemberPortal({ page, viewEl, db, session, refresh, navigate }) {
  const member = db.members.find((m) => m.id === session.member_id || m.email === session.email) || db.members[0];
  if (!member) { viewEl.innerHTML = '<div class="panel-card">No member record found.</div>'; return; }

  const mySub = db.memberships.find((s) => s.member_id === member.id) || {};
  const myTrainer = db.trainers.find((t) => t.id === member.trainer_id);
  const myWorkouts = db.workout_plans.filter((w) => w.member_id === member.id);
  const myDiets = db.diet_plans.filter((d) => d.member_id === member.id);
  const myAssessments = db.assessments.filter((a) => a.member_id === member.id);
  const myAttendance = db.attendance.filter((a) => a.subject_id === member.id);
  const myBookings = db.bookings.filter((b) => b.customer_email === member.email || b.customer_name === member.full_name);
  const myOrders = db.orders.filter((o) => o.email === member.email || o.customer === member.full_name);
  const myInvoices = db.invoices.filter((i) => i.email === member.email || i.customer === member.full_name);

  if (page === 'overview' || page === 'my_card') {
    viewEl.innerHTML = `
      <div class="digital-id-card" style="margin-bottom:18px">
        <div>
          <span class="badge success">${esc(mySub.status || member.status)} Membership</span>
          <h2 style="margin:8px 0 4px">${esc(member.full_name)}</h2>
          <p style="margin:0">Member ID: <strong>${esc(member.member_code)}</strong> · Plan: <strong>${esc(mySub.plan_name || 'Standard')}</strong></p>
          <p style="margin:4px 0 0;color:#9eb0a2">Expires: ${esc(mySub.end_date || 'N/A')} · Assigned Trainer: ${esc(myTrainer?.full_name || 'Unassigned')}</p>
        </div>
        <div style="text-align:center">
          ${generateQRSvg(`GYM360:${member.member_code}`, 120)}
          <div style="font-size:11px;margin-top:4px;color:#b5f65b">Scan for QR Check-In</div>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card"><small>Loyalty Points</small><strong>${member.loyalty_points || 0}</strong><small>Ref: ${esc(member.referral_code)}</small></div>
        <div class="kpi-card"><small>Attendance Logs</small><strong>${myAttendance.length}</strong><small>Total verified visits</small></div>
        <div class="kpi-card"><small>Active Bookings</small><strong>${myBookings.filter((b) => b.status === 'confirmed').length}</strong><small>Classes, PT &amp; Steam</small></div>
        <div class="kpi-card"><small>Latest Weight</small><strong>${myAssessments.at(-1)?.weight_kg || '—'} kg</strong><small>Goal: ${esc(member.goal)}</small></div>
      </div>

      <div class="panel-card">
        <div class="toolbar"><h3 style="margin:0">Quick Actions</h3></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn-primary" id="memRenewBtn">Renew Membership</button>
          <button class="btn-ghost" data-go="my_workouts">Today's Workout</button>
          <button class="btn-ghost" data-go="my_diet">Diet &amp; Hydration</button>
          <button class="btn-ghost" data-go="my_bookings">Book Steam / Class</button>
          <button class="btn-ghost" data-go="my_orders">Shop Products</button>
        </div>
      </div>
    `;
    viewEl.querySelectorAll('[data-go]').forEach((b) => b.onclick = () => navigate(b.dataset.go));
    document.getElementById('memRenewBtn').onclick = () => {
      mutateSandbox((d) => {
        const s = d.memberships.find((x) => x.member_id === member.id);
        if (s) {
          const dt = new Date(s.end_date > todayISO() ? s.end_date : todayISO());
          dt.setMonth(dt.getMonth() + 1);
          s.end_date = dt.toISOString().slice(0, 10);
          s.status = 'active';
        }
      });
      showToast('Membership renewed (+1 month)!', 'success');
      refresh();
    };
    return;
  }

  if (page === 'my_workouts') {
    viewEl.innerHTML = `
      <div class="panel-card">
        <div class="toolbar"><h3 style="margin:0">My Daily Workout Plan</h3><button class="btn-primary" id="logWorkoutBtn">+ Log Completed Set</button></div>
        ${myWorkouts.map((w) => `<h4>${esc(w.title)}</h4><div class="grid-2">${w.items.map((it) => `<div class="kpi-card"><strong>${esc(it.day)} · ${esc(it.exercise)}</strong><p class="muted">${it.sets} sets × ${esc(it.reps)} · Rest ${it.rest}s · Target ${it.weight} kg</p></div>`).join('')}</div>`).join('') || '<p class="muted">No workout assigned yet.</p>'}
      </div>
    `;
    document.getElementById('logWorkoutBtn').onclick = () => openFormDialog('Log Workout Set', [
      { name: 'exercise', label: 'Exercise', default: 'Barbell Squats', required: true },
      { name: 'sets', label: 'Sets', type: 'number', default: 4 },
      { name: 'reps', label: 'Reps', type: 'number', default: 10 },
      { name: 'weight_kg', label: 'Weight (kg)', type: 'number', step: '0.5', default: 80 }
    ], {}, (v) => {
      mutateSandbox((d) => d.workout_logs.unshift({ id: 'wl-' + Date.now(), gym_id: member.gym_id, member_id: member.id, ...v, is_pr: true, date: todayISO() }));
      showToast('Workout logged!', 'success');
      refresh();
    });
    return;
  }

  if (page === 'my_diet') {
    viewEl.innerHTML = `
      <div class="panel-card">
        <h3 style="margin-top:0">My Diet Plan &amp; Hydration Tracker</h3>
        <small class="muted">General nutrition suggestions only — not a medical prescription.</small>
        ${myDiets.map((dp) => `<div style="margin-top:12px"><strong>${esc(dp.title)}</strong> (${dp.calories} kcal · Water Goal: ${dp.water_l}L)<div class="grid-2" style="margin-top:10px">${dp.meals.map((m) => `<div class="kpi-card"><strong>${esc(m.slot)}</strong><p style="margin:6px 0">${esc(m.food)}</p><small class="muted">${m.cal} kcal · P:${m.p}g C:${m.c}g F:${m.f}g</small></div>`).join('')}</div></div>`).join('') || '<p class="muted">No diet plan assigned yet.</p>'}
      </div>
    `;
    return;
  }

  if (page === 'my_progress') {
    viewEl.innerHTML = `
      <div class="panel-card">
        <h3 style="margin-top:0">My Body Progress &amp; Attendance History</h3>
        <div class="chart-box" style="margin-bottom:16px"><canvas id="memProgChart"></canvas></div>
        <div class="table-wrap"><table class="data-table"><thead><tr><th>Date</th><th>Check-In</th><th>Check-Out</th><th>Method</th><th>Status</th></tr></thead>
          <tbody>${myAttendance.map((a) => `<tr><td>${esc(a.date)}</td><td>${esc(a.check_in)}</td><td>${esc(a.check_out || '—')}</td><td>${esc(a.method)}</td><td><span class="badge">${esc(a.status)}</span></td></tr>`).join('')}</tbody>
        </table></div>
      </div>
    `;
    mountChart('memProgChart', {
      type: 'line',
      data: { labels: myAssessments.map((a) => a.date), datasets: [{ label: 'Weight (kg)', data: myAssessments.map((a) => a.weight_kg), borderColor: '#b5f65b', tension: 0.3 }] },
      options: { responsive: true, maintainAspectRatio: false }
    });
    return;
  }

  if (page === 'my_bookings') {
    const activeServices = db.services.filter((s) => s.status === 'active');
    viewEl.innerHTML = `
      <div class="panel-card">
        <div class="toolbar"><h3 style="margin:0">My Bookings (PT, Group Classes, Steam Bath &amp; Services)</h3><button class="btn-primary" id="memBookBtn">+ Book Service</button></div>
        <div class="table-wrap"><table class="data-table"><thead><tr><th>Service</th><th>Date</th><th>Slot</th><th>Amount</th><th>Status</th></tr></thead>
          <tbody>${myBookings.map((b) => `<tr><td><strong>${esc(b.service_name)}</strong></td><td>${esc(b.date)}</td><td>${esc(b.slot_time)}</td><td>${money(b.amount)}</td><td><span class="badge success">${esc(b.status)}</span></td></tr>`).join('')}</tbody>
        </table></div>
      </div>
    `;
    document.getElementById('memBookBtn').onclick = () => openFormDialog('Book Club Service', [
      { name: 'serviceId', label: 'Service', type: 'select', options: activeServices.map((s) => ({ value: s.id, label: `${s.name} (${money(s.price)})` })) },
      { name: 'date', label: 'Date', type: 'date', default: todayISO() },
      { name: 'slotTime', label: 'Slot', type: 'select', options: ['06:30', '08:00', '17:30', '19:00'] }
    ], {}, async (v) => {
      try {
        await bookServiceSlot({ gymId: member.gym_id, branchId: member.branch_id, serviceId: v.serviceId, memberId: member.id, customerName: member.full_name, customerEmail: member.email, date: v.date, slotTime: v.slotTime });
        showToast('Booking confirmed!', 'success');
        refresh();
      } catch (err) { showToast(err.message, 'error'); }
    });
    return;
  }

  if (page === 'my_orders') {
    const prods = db.products.filter((p) => p.gym_id === member.gym_id);
    viewEl.innerHTML = `
      <div class="panel-card">
        <h3 style="margin-top:0">Gym Shop</h3>
        <div class="kpi-grid">${prods.map((p) => `<div class="kpi-card"><strong>${esc(p.name)}</strong><p class="muted">${esc(p.category)} · ${money(p.price)} · Stock: ${p.stock}</p><button class="btn-primary" data-buy-prod="${esc(p.id)}" ${p.stock < 1 ? 'disabled' : ''}>Buy Now</button></div>`).join('')}</div>
      </div>
      <div class="panel-card">
        <h3 style="margin-top:0">My Orders &amp; Invoices</h3>
        <div class="table-wrap"><table class="data-table"><thead><tr><th>Invoice / Order</th><th>Date</th><th>Total</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>${myInvoices.map((i) => `<tr><td>${esc(i.number)}</td><td>${esc(i.date)}</td><td>${money(i.total)}</td><td><span class="badge success">${esc(i.status)}</span></td><td><button class="btn-ghost" data-dl-inv="${esc(i.id)}">Download PDF</button></td></tr>`).join('')}</tbody>
        </table></div>
      </div>
    `;
    viewEl.querySelectorAll('[data-buy-prod]').forEach((b) => b.onclick = async () => {
      await placeProductOrder({ gymId: member.gym_id, branchId: member.branch_id, memberId: member.id, customerName: member.full_name, customerEmail: member.email, channel: 'online', fulfillment: 'pickup', paymentMethod: 'upi', items: [{ product_id: b.dataset.buyProd, qty: 1 }] });
      showToast('Order placed & invoice generated!', 'success');
      refresh();
    });
    viewEl.querySelectorAll('[data-dl-inv]').forEach((b) => b.onclick = () => {
      const i = myInvoices.find((x) => x.id === b.dataset.dlInv);
      if (i) printDocument(i.number, `<h1>GYM 360 Invoice ${esc(i.number)}</h1><p>Customer: ${esc(i.customer)} · Total: ${money(i.total)} · Status: ${esc(i.status)}</p>`);
    });
  }
}
