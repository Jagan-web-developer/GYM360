/**
 * GYM 360 — Trainer Panel, Workout Builder & Timer, Diet Planner, Body Assessments
 */
import { esc, printDocument, showToast, todayISO } from '../assets/js/export-utils.js';
import { mountChart, openFormDialog } from '../components/app-shell.js';
import { filterTenantRows, mutateSandbox } from './api.js';

export function renderTrainersModule({ viewEl, db, session, branchFilter, refresh }) {
  const trainers = filterTenantRows(db.trainers, session, branchFilter);
  const members = filterTenantRows(db.members, session, branchFilter);
  const bookings = filterTenantRows(db.bookings, session, branchFilter);

  viewEl.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card"><small>Trainers</small><strong>${trainers.length}</strong><small>Certified coaching staff</small></div>
      <div class="kpi-card"><small>Assigned Members</small><strong>${members.filter((m) => session.role !== 'trainer' || m.trainer_id === session.trainer_id).length}</strong><small>Active client roster</small></div>
      <div class="kpi-card"><small>PT Sessions Booked</small><strong>${bookings.filter((b) => b.service_name.toLowerCase().includes('personal')).length}</strong><small>Calendar reservations</small></div>
      <div class="kpi-card"><small>Avg Trainer Rating</small><strong>${(trainers.reduce((a, t) => a + Number(t.rating || 4.8), 0) / (trainers.length || 1)).toFixed(2)} ★</strong><small>Member feedback</small></div>
    </div>

    <div class="panel-card">
      <div class="toolbar"><h3 style="margin:0">Trainer Profiles, Specializations &amp; Commissions</h3><button class="btn-primary" id="addTrainerBtn">+ Add Trainer</button></div>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Trainer</th><th>Specialization</th><th>Experience</th><th>Availability</th><th>Commission %</th><th>Rating</th></tr></thead>
        <tbody>${trainers.map((t) => `
          <tr>
            <td><strong>${esc(t.full_name)}</strong></td>
            <td>${esc(t.specialization)}</td>
            <td>${t.experience_years} yrs</td>
            <td>${esc(t.availability)}</td>
            <td>${t.commission_pct}%</td>
            <td><span class="badge success">${t.rating} ★</span></td>
          </tr>`).join('')}</tbody>
      </table></div>
    </div>
  `;

  document.getElementById('addTrainerBtn').onclick = () => openFormDialog('Add Trainer', [
    { name: 'full_name', label: 'Full Name', required: true },
    { name: 'specialization', label: 'Specialization', required: true },
    { name: 'experience_years', label: 'Experience (Years)', type: 'number', default: 3 },
    { name: 'commission_pct', label: 'Commission %', type: 'number', default: 20 },
    { name: 'availability', label: 'Availability', default: 'Mon-Sat 6AM-8PM' }
  ], {}, (v) => {
    mutateSandbox((d) => d.trainers.push({ id: 'tr-' + Date.now(), gym_id: session.gym_id || 'gym-1', branch_id: branchFilter || 'br-1', ...v, rating: 4.8, active: true }));
    showToast('Trainer added & synced to Customer Website.', 'success');
    refresh();
  });
}

export function renderWorkoutsModule({ viewEl, db, session, refresh }) {
  const members = filterTenantRows(db.members, session, '').filter((m) => session.role !== 'trainer' || m.trainer_id === session.trainer_id);
  const plans = filterTenantRows(db.workout_plans, session, '');
  const logs = filterTenantRows(db.workout_logs, session, '');

  viewEl.innerHTML = `
    <div class="split-grid">
      <div class="panel-card">
        <div class="toolbar"><h3 style="margin:0">Workout Plans &amp; Custom Builder</h3><button class="btn-primary" id="addWpBtn">+ Create Workout Plan</button></div>
        ${plans.map((wp) => {
          const mem = db.members.find((m) => m.id === wp.member_id);
          return `<div class="kpi-card" style="margin-bottom:12px">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <strong>${esc(wp.title)}</strong>
              <span class="badge">${esc(wp.level)} · ${esc(wp.goal)}</span>
            </div>
            <small>Assigned to: ${esc(mem?.full_name || 'Template')}</small>
            <div style="margin-top:10px;display:grid;gap:6px">${wp.items.map((it) => `<div style="font-size:13px;padding:6px 10px;background:var(--panel-2);border-radius:8px"><strong>${esc(it.day)}</strong>: ${esc(it.exercise)} — ${it.sets}×${esc(it.reps)} · Rest ${it.rest}s · ${it.weight}kg</div>`).join('')}</div>
          </div>`;
        }).join('')}
      </div>

      <div class="panel-card">
        <h3 style="margin-top:0">Live Workout Rest Timer &amp; PR Logger</h3>
        <div style="text-align:center;padding:18px;background:var(--panel-2);border-radius:14px;margin-bottom:16px">
          <div style="font-size:44px;font-weight:900;color:var(--primary)" id="restTimerDisplay">01:00</div>
          <div style="display:flex;gap:8px;justify-content:center;margin-top:10px">
            <button class="btn-primary" id="start60Btn">60s Rest</button>
            <button class="btn-ghost" id="start90Btn">90s Rest</button>
            <button class="btn-ghost" id="stopTimerBtn">Reset</button>
          </div>
        </div>
        <h4>Recent Workout Completion &amp; Personal Records</h4>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Exercise</th><th>Sets×Reps</th><th>Weight</th><th>PR</th><th>Date</th></tr></thead>
          <tbody>${logs.map((l) => `<tr><td>${esc(l.exercise)}</td><td>${l.sets}×${l.reps}</td><td>${l.weight_kg} kg</td><td>${l.is_pr ? '<span class="badge success">PR</span>' : '—'}</td><td>${esc(l.date)}</td></tr>`).join('')}</tbody>
        </table></div>
      </div>
    </div>
  `;

  let timerInt = null;
  function startRest(sec) {
    if (timerInt) clearInterval(timerInt);
    let rem = sec;
    const draw = () => {
      const el = document.getElementById('restTimerDisplay');
      if (!el) { clearInterval(timerInt); return; }
      el.textContent = `${String(Math.floor(rem / 60)).padStart(2, '0')}:${String(rem % 60).padStart(2, '0')}`;
    };
    draw();
    timerInt = setInterval(() => {
      rem -= 1;
      draw();
      if (rem <= 0) { clearInterval(timerInt); showToast('Rest complete — start next set!', 'success'); }
    }, 1000);
  }
  document.getElementById('start60Btn').onclick = () => startRest(60);
  document.getElementById('start90Btn').onclick = () => startRest(90);
  document.getElementById('stopTimerBtn').onclick = () => { if (timerInt) clearInterval(timerInt); document.getElementById('restTimerDisplay').textContent = '01:00'; };

  document.getElementById('addWpBtn').onclick = () => openFormDialog('Assign Custom Workout Plan', [
    { name: 'member_id', label: 'Assign Member', type: 'select', options: members.map((m) => ({ value: m.id, label: m.full_name })) },
    { name: 'title', label: 'Plan Title', required: true, default: 'Lean Strength 4-Day Split' },
    { name: 'goal', label: 'Goal', type: 'select', options: ['muscle_gain', 'weight_loss', 'strength', 'cardio', 'home'] },
    { name: 'level', label: 'Difficulty', type: 'select', options: ['beginner', 'intermediate', 'advanced'] },
    { name: 'exercise', label: 'Primary Exercise', default: 'Barbell Squats' },
    { name: 'sets', label: 'Sets', type: 'number', default: 4 },
    { name: 'reps', label: 'Reps', default: '8-10' },
    { name: 'rest', label: 'Rest (sec)', type: 'number', default: 90 }
  ], {}, (v) => {
    mutateSandbox((d) => d.workout_plans.unshift({
      id: 'wp-' + Date.now(), gym_id: session.gym_id || 'gym-1', member_id: v.member_id, trainer_id: session.trainer_id || 'tr-1',
      title: v.title, goal: v.goal, level: v.level,
      items: [{ day: 'MON', exercise: v.exercise, sets: Number(v.sets), reps: v.reps, rest: Number(v.rest), weight: 40, motion_key: 'squats' }]
    }));
    showToast('Workout plan assigned & synced to Member Portal.', 'success');
    refresh();
  });
}

export function renderDietModule({ viewEl, db, session, refresh }) {
  const members = filterTenantRows(db.members, session, '').filter((m) => session.role !== 'trainer' || m.trainer_id === session.trainer_id);
  const diets = filterTenantRows(db.diet_plans, session, '');

  viewEl.innerHTML = `
    <div class="panel-card">
      <div class="toolbar">
        <div>
          <h3 style="margin:0">Diet &amp; Nutrition Planner (Veg, Non-Veg &amp; South Indian)</h3>
          <small class="muted">Informational nutrition guidance only — not a medical prescription. Always review allergies.</small>
        </div>
        <button class="btn-primary" id="addDietBtn">+ Create Diet Plan</button>
      </div>
      ${diets.map((dp) => {
        const mem = db.members.find((m) => m.id === dp.member_id);
        return `<div class="kpi-card" style="margin-bottom:14px">
          <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px">
            <strong>${esc(dp.title)} — ${esc(mem?.full_name || 'Member')}</strong>
            <span class="badge">${esc(dp.preference)} · ${dp.calories} kcal · P:${dp.protein_g}g C:${dp.carbs_g}g F:${dp.fat_g}g · Water ${dp.water_l}L</span>
          </div>
          <small class="muted">Allergies noted: ${esc(dp.allergies || 'None')}</small>
          <div class="grid-2" style="margin-top:12px">${dp.meals.map((m) => `<div style="padding:10px;background:var(--panel-2);border-radius:10px"><strong>${esc(m.slot)}</strong><br><span style="font-size:13px">${esc(m.food)}</span><br><small class="muted">${m.cal} kcal · P ${m.p}g / C ${m.c}g / F ${m.f}g</small></div>`).join('')}</div>
        </div>`;
      }).join('')}
    </div>
  `;

  document.getElementById('addDietBtn').onclick = () => openFormDialog('Create Member Diet Plan', [
    { name: 'member_id', label: 'Member', type: 'select', options: members.map((m) => ({ value: m.id, label: m.full_name })) },
    { name: 'title', label: 'Plan Title', required: true, default: 'Balanced South Indian Fat Loss' },
    { name: 'preference', label: 'Dietary Preference', type: 'select', options: ['south_indian', 'veg', 'non_veg', 'eggetarian', 'vegan'] },
    { name: 'calories', label: 'Daily Calorie Target', type: 'number', default: 1950 },
    { name: 'protein_g', label: 'Protein (g)', type: 'number', default: 120 },
    { name: 'water_l', label: 'Water Target (L)', type: 'number', step: '0.5', default: 3 },
    { name: 'allergies', label: 'Food Allergies / Restrictions', default: 'None' }
  ], {}, (v) => {
    mutateSandbox((d) => d.diet_plans.unshift({
      id: 'dp-' + Date.now(), gym_id: session.gym_id || 'gym-1', member_id: v.member_id, trainer_id: session.trainer_id || 'tr-1',
      ...v, carbs_g: Math.round(v.calories * 0.45 / 4), fat_g: Math.round(v.calories * 0.25 / 9),
      meals: [
        { slot: 'Breakfast', food: v.preference === 'veg' ? '2 Ragi Idli + Sambar + Sprouts' : '2 Dosa + Sambar + 2 Boiled Eggs', cal: 460, p: 24, c: 58, f: 12 },
        { slot: 'Lunch', food: '1.5 Cup Red Rice + Dal/Paneer or Grilled Chicken + Poriyal', cal: 650, p: 42, c: 76, f: 18 },
        { slot: 'Snack', food: 'Buttermilk + Roasted Peanuts / Sundal', cal: 280, p: 16, c: 28, f: 10 },
        { slot: 'Dinner', food: '2 Phulka + Vegetable Kurma / Tofu + Salad', cal: 560, p: 32, c: 62, f: 18 }
      ]
    }));
    showToast('Diet plan assigned & synced to Member Portal.', 'success');
    refresh();
  });
}

export function renderAssessmentsModule({ viewEl, db, session, refresh }) {
  const members = filterTenantRows(db.members, session, '').filter((m) => session.role !== 'trainer' || m.trainer_id === session.trainer_id);
  const assessments = filterTenantRows(db.assessments, session, '');

  viewEl.innerHTML = `
    <div class="panel-card">
      <div class="toolbar">
        <div>
          <h3 style="margin:0">Body Assessment &amp; Private Progress Tracking</h3>
          <small class="muted">Sensitive body measurements &amp; before/after progress photos are strictly access-controlled to member + assigned trainer.</small>
        </div>
        <div style="display:flex;gap:8px">
          <button class="btn-ghost" id="dlProgReportBtn">Download Progress PDF</button>
          <button class="btn-primary" id="addAssessBtn">+ Log Assessment</button>
        </div>
      </div>
      <div class="chart-box" style="margin-bottom:18px"><canvas id="weightProgChart"></canvas></div>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Date</th><th>Member</th><th>Height / Weight</th><th>BMI</th><th>Body Fat %</th><th>Chest / Waist / Hip / Arm (cm)</th></tr></thead>
        <tbody>${assessments.map((a) => {
          const m = db.members.find((x) => x.id === a.member_id);
          const bmi = (a.weight_kg / ((a.height_cm / 100) ** 2)).toFixed(1);
          return `<tr><td>${esc(a.date)}</td><td>${esc(m?.full_name || 'Member')}</td><td>${a.height_cm} cm · <strong>${a.weight_kg} kg</strong></td><td>${bmi}</td><td>${a.body_fat}%</td><td>${a.chest} / ${a.waist} / ${a.hip} / ${a.arm}</td></tr>`;
        }).join('')}</tbody>
      </table></div>
    </div>
  `;

  mountChart('weightProgChart', {
    type: 'line',
    data: {
      labels: assessments.map((a) => a.date),
      datasets: [
        { label: 'Weight (kg)', data: assessments.map((a) => a.weight_kg), borderColor: '#b5f65b', tension: 0.3 },
        { label: 'Body Fat %', data: assessments.map((a) => a.body_fat), borderColor: '#38bdf8', tension: 0.3 }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false }
  });

  document.getElementById('dlProgReportBtn').onclick = () => {
    printDocument('GYM 360 Progress Report', `<h1>GYM 360 Body Transformation Report</h1><p class="meta">Generated ${todayISO()}</p><table><thead><tr><th>Date</th><th>Weight (kg)</th><th>Body Fat %</th><th>Waist (cm)</th></tr></thead><tbody>${assessments.map((a) => `<tr><td>${a.date}</td><td>${a.weight_kg}</td><td>${a.body_fat}%</td><td>${a.waist}</td></tr>`).join('')}</tbody></table>`);
  };

  document.getElementById('addAssessBtn').onclick = () => openFormDialog('New Body Assessment', [
    { name: 'member_id', label: 'Member', type: 'select', options: members.map((m) => ({ value: m.id, label: m.full_name })) },
    { name: 'height_cm', label: 'Height (cm)', type: 'number', default: 174 },
    { name: 'weight_kg', label: 'Weight (kg)', type: 'number', step: '0.1', required: true },
    { name: 'body_fat', label: 'Body Fat %', type: 'number', step: '0.1', default: 17 },
    { name: 'chest', label: 'Chest (cm)', type: 'number', default: 100 },
    { name: 'waist', label: 'Waist (cm)', type: 'number', default: 80 },
    { name: 'hip', label: 'Hip (cm)', type: 'number', default: 95 },
    { name: 'arm', label: 'Arm (cm)', type: 'number', step: '0.1', default: 35 }
  ], {}, (v) => {
    mutateSandbox((d) => d.assessments.push({
      id: 'as-' + Date.now(), gym_id: session.gym_id || 'gym-1', member_id: v.member_id, date: todayISO(),
      height_cm: Number(v.height_cm), weight_kg: Number(v.weight_kg), body_fat: Number(v.body_fat),
      chest: Number(v.chest), waist: Number(v.waist), hip: Number(v.hip), arm: Number(v.arm)
    }));
    showToast('Assessment logged & charts updated.', 'success');
    refresh();
  });
}
