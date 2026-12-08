import { ENV, isRazorpayConfigured, isSupabaseConfigured } from '../../config/env.js';
import { applyTheme, toggleTheme } from './theme.js';
import { getLang, setLang } from './i18n.js';
import { esc, money, showToast, todayISO } from './export-utils.js';
import { initAnimations } from './animations.js';
import { MotionStudioController } from './motion-studio.js';
import { initPWA } from './pwa.js';
import { getActiveSession } from './supabase-client.js';
import { bookServiceSlot, callEdgeFunction, loadStore, mutateSandbox, placeProductOrder, subscribeRealtime } from '../../modules/api.js';
import { WEEKLY_CLASSES, scheduleDate, weeklySchedule, submitWebsiteRequest } from '../../modules/website.js';

const motion = new MotionStudioController();
let store = null, session = null, annualBilling = false, chosenPlan = null, cart = [], checkoutMode = 'plan', payMethod = 'razorpay_upi', activeShopFilter = 'all', activeProgramKey = 'weight', scheduleBookings = [], scheduleBusy = false, currentPhoto = 0, activeBookingService = null;
const programCatalog = {
  weight: { tag: 'Hypertrophy · 4 Days/Week', title: 'Weight Training', desc: 'Controlled compound and isolation movements focused on steady progressive overload.', items: [['Barbell Squats', '4 sets × 8–10 reps'], ['Incline Dumbbell Press', '4 sets × 10 reps'], ['Lat Pulldowns', '3 sets × 12 reps'], ['Romanian Deadlifts', '3 sets × 10 reps']] },
  cardio: { tag: 'Endurance · 3–5 Days/Week', title: 'Cardio & HIIT', desc: 'Boost stamina, heart health, and calorie expenditure with interval blocks.', items: [['Treadmill Intervals', '20 min alternating pace'], ['Rowing Machine Sprint', '6 rounds × 45s'], ['Battle Ropes', '4 rounds × 30s'], ['Cycling Cooldown', '10 min steady recovery']] },
  yoga: { tag: 'Mobility · Daily / Recovery', title: 'Yoga & Flow', desc: 'Improve joint range of motion, core control, and post-lift recovery.', items: [['Sun Salutations', '10 min dynamic warm-up'], ['Hip & Hamstring Flow', '15 min deep mobility'], ['Core Balance Hold', '10 min stability work'], ['Guided Breathwork', '5 min nervous system reset']] },
  strength: { tag: 'Power · 3–4 Days/Week', title: 'Strength Training', desc: 'Build foundational maximal strength and athletic posture.', items: [['Deadlifts', '4 sets × 5 reps'], ['Overhead Barbell Press', '4 sets × 6 reps'], ['Weighted Pull-ups', '3 sets × 6–8 reps'], ["Farmer's Carries", '3 rounds × 40m']] }
};
const galleryPhotos = [
  { src: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1200&q=85', caption: 'Main Free-Weights Arena' },
  { src: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=1200&q=85', caption: 'Functional & Conditioning Rig' },
  { src: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=1200&q=85', caption: 'Barbell & Squat Zone' }
];
const weekSplit = WEEKLY_CLASSES;
function openModal(id) { document.getElementById(id)?.classList.add('show'); }
function closeModal(id) { document.getElementById(id)?.classList.remove('show'); if (id === 'goalModal') motion.stop(); }
async function refreshData() {
  session = await getActiveSession(); store = await loadStore(session);
  renderHeroStats(); renderPlans(); renderTrainers(); renderCatalog(); renderAuthArea();
  try { scheduleBookings = await weeklySchedule(); }
  catch (err) { scheduleBookings = []; showToast(err.message, 'error'); }
  renderSchedule();
}
function renderAuthArea() {
  const area = document.getElementById('authArea'); if (!area) return;
  if (!session) { area.innerHTML = `<a class="btn sm" href="login.html">Login</a>`; return; }
  const roleMap = { super_admin: 'super-admin/', gym_admin: 'gym-admin/', branch_manager: 'branch-manager/', trainer: 'trainer/', receptionist: 'receptionist/', accountant: 'accountant/', inventory_manager: 'inventory-manager/', staff: 'staff/', member: 'member/' };
  area.innerHTML = `<a class="btn sm" href="${roleMap[session.role] || 'member/'}">${esc(session.name.split(' ')[0])} · Portal →</a>`;
}
function renderHeroStats() {
  const db = store.db;
  const mEl = document.getElementById('heroMemberCount'), sEl = document.getElementById('heroServiceCount');
  if (mEl) mEl.textContent = String(125 + db.members.filter((m) => m.gym_id === 'gym-1' || !m.gym_id).length);
  if (sEl) sEl.textContent = String(db.services.filter((s) => s.status === 'active').length);
}
function renderTrainers() {
  const grid = document.getElementById('trainersGrid'); if (!grid) return;
  grid.innerHTML = store.db.trainers.filter((t) => t.active !== false).map((tr) => `
    <article class="card trainer-card"><div class="trainer-avatar">${esc(tr.full_name.split(' ').map((n) => n[0]).join('').slice(0, 2))}</div><h3>${esc(tr.full_name)}</h3><p class="muted" style="font-size:13px">${esc(tr.specialization)}</p><p style="font-size:12.5px;margin:8px 0">⭐ ${esc(tr.rating || tr.rating_avg || 4.8)} · ${esc(tr.experience_years)} yrs exp</p><button class="btn sm outline" data-book-pt="${esc(tr.full_name)}">Book 1-on-1 Session</button></article>`).join('');
  grid.querySelectorAll('[data-book-pt]').forEach((btn) => { btn.onclick = () => { const pt = store.db.services.find((s) => s.name.toLowerCase().includes('personal training')); if (pt) openServiceBookingModal(pt); }; });
}
function renderPlans() {
  const grid = document.getElementById('plansGrid'); if (!grid) return;
  const plans = store.db.membership_plans.filter((p) => p.active !== false && p.is_active !== false).slice(0, 3);
  grid.innerHTML = plans.map((p) => {
    const base = Number(p.price || 0), price = annualBilling ? Math.round(base * 0.8) : base, feats = Array.isArray(p.benefits) ? p.benefits : [];
    return `<article class="card plan ${p.featured || p.is_featured ? 'featured' : ''}"><div>${(p.featured || p.is_featured) ? '<div class="eyebrow">Most popular</div>' : ''}<h3>${esc(p.name)}</h3><div class="price">${money(price)} <small>${annualBilling ? '/ mo (billed yearly)' : '/ month'}</small></div><ul>${feats.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></div><button class="btn ${p.featured || p.is_featured ? '' : 'outline'}" data-select-plan="${esc(p.id)}">Choose ${esc(p.name)}</button></article>`;
  }).join('');
  grid.querySelectorAll('[data-select-plan]').forEach((btn) => {
    btn.onclick = () => {
      const p = store.db.membership_plans.find((x) => x.id === btn.dataset.selectPlan); if (!p) return;
      const price = annualBilling ? Math.round(Number(p.price) * 0.8) : Number(p.price);
      chosenPlan = { id: p.id, name: p.name, price, cycle: annualBilling ? 'Annual (20% off)' : 'Monthly', months: annualBilling ? 12 : 1 };
      checkoutMode = 'plan';
      document.getElementById('selectedPlanBox').innerHTML = `<strong>${esc(p.name)} Plan</strong> <span class="muted">(${chosenPlan.cycle})</span><div style="font-size:22px;font-weight:900;color:var(--primary);margin-top:4px">${money(price)} / mo</div>`;
      openCheckoutModal();
    };
  });
}
function renderCatalog() {
  const box = document.getElementById('gymCatalog'); if (!box) return;
  const db = store.db;
  const prods = db.products.map((p) => ({ kind: 'product', id: p.id, name: p.name, sub: `${p.category} · Stock: ${p.stock}`, price: p.price, category: p.category, disabled: p.stock < 1 }));
  const srvs = db.services.filter((s) => s.status === 'active').map((s) => ({ kind: 'service', id: s.id, name: s.name, sub: `${s.category} · ${s.duration} mins · Cap: ${s.capacity}`, price: s.price, category: 'Service', disabled: false }));
  const items = [...prods, ...srvs].filter((it) => activeShopFilter === 'all' || it.category === activeShopFilter);
  box.innerHTML = items.map((it) => `<article class="card" style="padding:20px;display:flex;flex-direction:column;justify-content:space-between;gap:12px"><div><span class="badge">${esc(it.category)}</span><h3 style="margin:10px 0 4px;font-size:18px">${esc(it.name)}</h3><p class="muted" style="font-size:13px">${esc(it.sub)}</p></div><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><strong style="font-size:18px;color:var(--primary)">${money(it.price)}</strong>${it.kind === 'product' ? `<button class="btn sm" data-add-cart="${esc(it.id)}" ${it.disabled ? 'disabled' : ''}>${it.disabled ? 'Out of Stock' : '+ Add to Cart'}</button>` : `<button class="btn sm outline" data-book-srv="${esc(it.id)}">Book Slot</button>`}</div></article>`).join('');
  box.querySelectorAll('[data-add-cart]').forEach((btn) => {
    btn.onclick = () => {
      const prod = db.products.find((p) => p.id === btn.dataset.addCart); if (!prod) return;
      const existing = cart.find((c) => c.product_id === prod.id);
      if (existing) { if (existing.qty >= prod.stock) { showToast('Max available stock reached.', 'warning'); return; } existing.qty += 1; } else cart.push({ product_id: prod.id, name: prod.name, price: prod.price, qty: 1 });
      document.getElementById('cartCount').textContent = String(cart.reduce((s, c) => s + c.qty, 0));
      showToast(`${prod.name} added to cart.`, 'success');
    };
  });
  box.querySelectorAll('[data-book-srv]').forEach((btn) => { btn.onclick = () => { const srv = db.services.find((s) => s.id === btn.dataset.bookSrv); if (srv) openServiceBookingModal(srv); }; });
}
function openServiceBookingModal(srv) {
  activeBookingService = srv;
  document.getElementById('bkServiceName').textContent = srv.name;
  document.getElementById('bkServiceMeta').textContent = `${srv.category} · ${srv.duration} mins · ${money(srv.price)} · Max ${srv.capacity}/slot`;
  document.getElementById('bkDate').value = todayISO();
  if (session) { document.getElementById('bkCustName').value = session.name; document.getElementById('bkCustEmail').value = session.email; }
  openModal('bookingModal');
}
function renderSchedule() {
  const ordered = [...weekSplit.slice(1), weekSplit[0]], todayCode = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', weekday: 'short' }).format(new Date()).toUpperCase(), el = document.getElementById('scheduleList');
  if (!el) return;
  el.innerHTML = ordered.map((slot) => {
    const date = scheduleDate(slot.day), isToday = slot.day === todayCode;
    const isBooked = scheduleBookings.some((b) => b.schedule_day === slot.day && b.date === date && b.status === 'confirmed');
    return `<div class="day ${isToday ? 'today' : ''}"><div class="day-left"><strong>${slot.day}</strong><div><div>${esc(slot.title)} ${isToday ? '<span class="today-badge">Today</span>' : ''}</div><small class="muted">${slot.time} · ${date}</small></div></div>${slot.slot ? `<button class="btn sm outline" type="button" data-day="${slot.day}" data-action="${isBooked ? 'cancel' : 'book'}" ${scheduleBusy ? 'disabled' : ''}>${isBooked ? '✓ Booked · Cancel' : 'Book'}</button>` : '<span class="muted">Rest day</span>'}</div>`;
  }).join('');
  el.querySelectorAll('[data-day]').forEach((row) => {
    row.onclick = async () => {
      if (scheduleBusy) return;
      const day = row.dataset.day, action = row.dataset.action;
      scheduleBusy = true; renderSchedule();
      try {
        scheduleBookings = await weeklySchedule(action, day);
        showToast(`${action === 'cancel' ? 'Cancelled' : 'Booked'} ${day} (${scheduleDate(day)}).${!isSupabaseConfigured() ? ' Saved in sandbox.' : ''}`, 'success');
      } catch (err) { showToast(err.message, 'error'); }
      finally { scheduleBusy = false; renderSchedule(); }
    };
  });
}
function openCheckoutModal() {
  if (checkoutMode === 'cart') {
    if (!cart.length) { showToast('Your cart is empty.', 'warning'); return; }
    const sum = cart.reduce((a, c) => a + c.price * c.qty, 0);
    document.getElementById('checkoutHeading').textContent = 'Shop Checkout';
    document.getElementById('checkoutModalSummary').innerHTML = cart.map((c) => `<div>${esc(c.name)} × ${c.qty} — <strong>${money(c.price * c.qty)}</strong></div>`).join('') + `<hr style="border-color:var(--border);margin:8px 0"><strong>Subtotal: ${money(sum)} (+ applicable GST)</strong>`;
  } else {
    if (!chosenPlan) { showToast('Please choose a membership plan first.'); document.getElementById('membership')?.scrollIntoView({ behavior: 'smooth' }); return; }
    document.getElementById('checkoutHeading').textContent = 'Membership Checkout';
    document.getElementById('checkoutModalSummary').innerHTML = `<strong>${esc(chosenPlan.name)} Plan</strong> — ${chosenPlan.cycle}<br><span style="color:var(--primary);font-weight:800;font-size:18px">${money(chosenPlan.price * chosenPlan.months)} total</span>`;
  }
  if (session) { document.getElementById('checkoutName').value = session.name; document.getElementById('checkoutEmail').value = session.email; }
  document.getElementById('checkoutDisclaimer').textContent = isRazorpayConfigured() ? 'Live Razorpay order creation & server-side HMAC verification enabled.' : 'Sandbox Checkout Mode: Configure Razorpay & Supabase Edge Function secrets for live transactions.';
  openModal('checkoutModal');
}
function initEvents() {
  window.addEventListener('load', () => setTimeout(() => document.getElementById('preloader')?.classList.add('done'), 350));
  window.addEventListener('scroll', () => { const h = document.documentElement; document.getElementById('scrollProgress').style.width = `${((h.scrollTop / (h.scrollHeight - h.clientHeight || 1)) * 100).toFixed(1)}%`; document.getElementById('siteHeader')?.classList.toggle('scrolled', h.scrollTop > 24); }, { passive: true });
  document.getElementById('themeToggleBtn').onclick = () => toggleTheme();
  const langSel = document.getElementById('langSelect'); langSel.value = getLang(); langSel.onchange = (e) => setLang(e.target.value);
  document.getElementById('mobileMenuBtn').onclick = () => document.getElementById('navlinks').classList.toggle('open');
  document.querySelectorAll('[data-close-modal]').forEach((b) => b.onclick = () => closeModal(b.dataset.closeModal));
  document.querySelectorAll('.modal').forEach((m) => m.onclick = (e) => { if (e.target === m) closeModal(m.id); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelectorAll('.modal.show').forEach((m) => closeModal(m.id)); });
  document.querySelectorAll('[data-prog]').forEach((card) => {
    card.onclick = () => {
      activeProgramKey = card.dataset.prog; const p = programCatalog[activeProgramKey];
      document.getElementById('progTag').textContent = p.tag; document.getElementById('progTitle').textContent = p.title; document.getElementById('progDesc').textContent = p.desc;
      document.getElementById('progExercises').innerHTML = p.items.map((i) => `<div class="workout"><b>${i[0]}</b><small>${i[1]}</small></div>`).join('');
      openModal('programModal');
    };
  });
  document.getElementById('activateProgBtn').onclick = () => { closeModal('programModal'); openModal('profileModal'); };
  document.querySelectorAll('[data-goal]').forEach((card) => card.onclick = () => motion.showGoal(card.dataset.goal, openModal));
  document.getElementById('demoPlayBtn').onclick = () => motion.togglePlay();
  document.getElementById('demoScrubber').oninput = (e) => motion.scrub(e.target.value);
  document.querySelectorAll('[data-layer]').forEach((b) => b.onclick = () => motion.toggleLayer(b.dataset.layer, b));
  document.querySelectorAll('[data-speed]').forEach((b) => b.onclick = () => motion.setSpeed(Number(b.dataset.speed), b));
  document.querySelectorAll('[data-filter]').forEach((btn) => { btn.onclick = () => { document.querySelectorAll('[data-filter]').forEach((b) => b.classList.remove('active')); btn.classList.add('active'); const cat = btn.dataset.filter; document.querySelectorAll('.gallery-item').forEach((item) => item.classList.toggle('hidden', cat !== 'all' && item.dataset.cat !== cat)); }; });
  document.querySelectorAll('[data-lightbox]').forEach((el) => { el.onclick = () => { currentPhoto = Number(el.dataset.lightbox); document.getElementById('lightboxImg').src = galleryPhotos[currentPhoto].src; document.getElementById('lightboxCaption').textContent = galleryPhotos[currentPhoto].caption; openModal('lightboxModal'); }; });
  document.getElementById('prevPhotoBtn').onclick = () => { currentPhoto = (currentPhoto - 1 + galleryPhotos.length) % galleryPhotos.length; document.getElementById('lightboxImg').src = galleryPhotos[currentPhoto].src; document.getElementById('lightboxCaption').textContent = galleryPhotos[currentPhoto].caption; };
  document.getElementById('nextPhotoBtn').onclick = () => { currentPhoto = (currentPhoto + 1) % galleryPhotos.length; document.getElementById('lightboxImg').src = galleryPhotos[currentPhoto].src; document.getElementById('lightboxCaption').textContent = galleryPhotos[currentPhoto].caption; };
  document.querySelectorAll('[data-shop-filter]').forEach((btn) => { btn.onclick = () => { document.querySelectorAll('[data-shop-filter]').forEach((b) => b.classList.remove('active')); btn.classList.add('active'); activeShopFilter = btn.dataset.shopFilter; renderCatalog(); }; });
  document.getElementById('cartBtn').onclick = () => { checkoutMode = 'cart'; openCheckoutModal(); };
  document.getElementById('calcBmiBtn').onclick = () => {
    const h = Number(document.getElementById('height').value) / 100, w = Number(document.getElementById('weight').value), txt = document.getElementById('bmiText'), ptr = document.getElementById('bmiPointer');
    if (!h || !w || h <= 0 || w <= 0) { txt.textContent = 'Please enter valid height and weight.'; return; }
    const bmi = w / (h * h), cat = bmi < 18.5 ? 'Below typical range' : bmi < 25 ? 'Typical range' : bmi < 30 ? 'Above typical range' : 'High range';
    txt.innerHTML = `Your BMI: <strong style="color:var(--primary);font-size:18px">${bmi.toFixed(1)}</strong> — ${cat}`;
    ptr.style.left = `${Math.min(Math.max(((bmi - 12) / 24) * 100, 3), 97).toFixed(1)}%`;
  };
  [document.getElementById('myPlanBtn'), document.getElementById('buildPlanHeroBtn'), document.getElementById('step1Btn')].forEach((b) => { if (b) b.onclick = () => openModal('profileModal'); });
  document.getElementById('profileForm').onsubmit = (e) => {
    e.preventDefault();
    const name = document.getElementById('memberName').value.trim(), height = Number(document.getElementById('memberHeight').value), weight = Number(document.getElementById('memberWeight').value), goal = document.getElementById('fitnessGoal').value;
    const bmi = weight / ((height / 100) ** 2), track = goal === 'auto' ? (bmi < 18.5 ? 'Muscle & Strength' : bmi >= 25 ? 'Fat Loss & Conditioning' : 'Balanced Recomp') : goal;
    const out = document.getElementById('fitnessRecommendation');
    out.innerHTML = `<h3 style="color:var(--primary)">Hi ${esc(name)}!</h3><p>Estimated BMI: <strong>${bmi.toFixed(1)}</strong> · Recommended Track: <strong>${esc(track)}</strong></p><p class="muted" style="font-size:12px">Sign in to the Member Portal for daily sets, reps, South Indian diet planner, and trainer tracking.</p>`;
    out.classList.remove('hidden');
  };
  document.getElementById('billingSwitch').onclick = () => { annualBilling = !annualBilling; document.getElementById('billingSwitch').classList.toggle('on', annualBilling); renderPlans(); };
  document.getElementById('openCheckoutBtn').onclick = () => { checkoutMode = 'plan'; openCheckoutModal(); };
  document.querySelectorAll('[data-pay]').forEach((b) => { b.onclick = () => { document.querySelectorAll('[data-pay]').forEach((x) => x.classList.remove('active')); b.classList.add('active'); payMethod = b.dataset.pay; }; });
  document.getElementById('checkoutForm').onsubmit = async (e) => {
    e.preventDefault();
    const name = document.getElementById('checkoutName').value.trim(), email = document.getElementById('checkoutEmail').value.trim(), phone = document.getElementById('checkoutPhone').value.trim(), coupon = document.getElementById('checkoutCoupon').value.trim();
    try {
      if (checkoutMode === 'cart') {
        await placeProductOrder({ gymId: 'gym-1', branchId: 'br-1', customerName: name, customerEmail: email, channel: 'online', fulfillment: 'pickup', paymentMethod: payMethod === 'cash' ? 'cash' : 'upi', couponCode: coupon, items: cart });
        cart = []; document.getElementById('cartCount').textContent = '0'; showToast('Order placed! Inventory & Admin Sales updated.', 'success');
      } else if (chosenPlan) {
        if (isSupabaseConfigured() && payMethod.startsWith('razorpay')) {
          const res = await callEdgeFunction('razorpay-create-order', { gym_id: 'gym-1', purpose: 'membership', amount_inr: chosenPlan.price * chosenPlan.months, method: payMethod });
          if (!res.ok) throw new Error(res.message || res.error);
        }
        mutateSandbox((db) => {
          let m = db.members.find((x) => x.email === email || x.phone === phone);
          if (!m) { const code = 'GYM' + String(db.members.length + 1).padStart(3, '0'); m = { id: 'mem-' + Date.now(), gym_id: 'gym-1', branch_id: 'br-1', member_code: code, full_name: name, email, phone, goal: chosenPlan.name, health_consent: true, referral_code: 'REF-' + code, loyalty_points: 150, status: 'active' }; db.members.unshift(m); } else m.status = 'active';
          const end = new Date(); end.setMonth(end.getMonth() + chosenPlan.months);
          db.memberships.unshift({ id: 'ms-' + Date.now(), gym_id: 'gym-1', branch_id: 'br-1', member_id: m.id, member_code: m.member_code, member_name: name, plan_name: chosenPlan.name, plan_type: chosenPlan.months === 12 ? 'annual' : 'monthly', start_date: todayISO(), end_date: end.toISOString().slice(0, 10), price_paid: chosenPlan.price * chosenPlan.months, status: 'active' });
          db.income.unshift({ id: 'inc-' + Date.now(), gym_id: 'gym-1', branch_id: 'br-1', category: 'membership', description: `${name} - ${chosenPlan.name}`, amount: chosenPlan.price * chosenPlan.months, mode: payMethod === 'cash' ? 'cash' : 'upi', date: todayISO() });
        });
        showToast(`Membership activated for ${name}! Synced with Admin & Billing.`, 'success');
      }
      closeModal('checkoutModal'); await refreshData();
    } catch (err) { showToast(err.message, 'error'); }
  };
  document.getElementById('serviceBookingForm').onsubmit = async (e) => {
    e.preventDefault(); if (!activeBookingService) return;
    try {
      const res = await bookServiceSlot({ gymId: 'gym-1', branchId: 'br-1', serviceId: activeBookingService.id, customerName: document.getElementById('bkCustName').value.trim(), customerEmail: document.getElementById('bkCustEmail').value.trim(), date: document.getElementById('bkDate').value, slotTime: document.getElementById('bkSlot').value });
      closeModal('bookingModal'); showToast(`Booking ${res.booking?.status || 'confirmed'} for ${activeBookingService.name}!`, 'success');
    } catch (err) { showToast(err.message, 'error'); }
  };
  document.getElementById('regForm').onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target, button = form.querySelector('[type="submit"]');
    if (button.disabled) return;
    const name = document.getElementById('regName').value.trim(), email = document.getElementById('regEmail').value.trim(), phone = document.getElementById('regPhone').value.trim(), goal = document.getElementById('regGoal').value;
    button.disabled = true;
    try {
      const result = await submitWebsiteRequest({ kind: 'registration', name, email, phone, goal, consent: document.getElementById('regConsent').checked });
      form.reset(); showToast(result.mode === 'sandbox' ? `Registered ${name} in sandbox. Saved in this browser only.` : `Registered ${name}! Your gym will contact you.`, 'success');
    } catch (err) { showToast(err.message, 'error'); }
    finally { button.disabled = false; }
  };
  document.getElementById('enqForm').onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target, button = form.querySelector('[type="submit"]');
    if (button.disabled) return;
    const name = document.getElementById('enqName').value.trim() || 'Website Visitor', phone = document.getElementById('enqPhone').value.trim(), msg = document.getElementById('enqMsg').value.trim();
    button.disabled = true;
    try {
      const result = await submitWebsiteRequest({ kind: 'enquiry', name, phone, message: msg });
      form.reset(); showToast(result.mode === 'sandbox' ? 'Enquiry saved in sandbox, in this browser only.' : 'Enquiry sent to your gym!', 'success');
    } catch (err) { showToast(err.message, 'error'); }
    finally { button.disabled = false; }
  };
  document.querySelectorAll('.faq-item').forEach((item) => { item.onclick = () => item.classList.toggle('open'); });
  document.getElementById('chatToggleBtn').onclick = () => document.getElementById('chatPanel').classList.toggle('show');
  document.getElementById('closeChatBtn').onclick = () => document.getElementById('chatPanel').classList.remove('show');
  document.querySelectorAll('[data-chip]').forEach((c) => { c.onclick = () => { document.getElementById('chatInput').value = c.dataset.chip; document.getElementById('chatForm').dispatchEvent(new Event('submit', { cancelable: true })); }; });
  document.getElementById('chatForm').onsubmit = async (e) => {
    e.preventDefault();
    const input = document.getElementById('chatInput'), msg = input.value.trim(); if (!msg) return;
    const body = document.getElementById('chatBody'); body.innerHTML += `<div class="chat-msg user">${esc(msg)}</div>`; input.value = ''; body.scrollTop = body.scrollHeight;
    let reply = '';
    if (isSupabaseConfigured()) {
      const res = await callEdgeFunction('ai-assistant', { feature_name: 'customer_chatbot', prompt: msg, context: { plans: store.db.membership_plans.map((p) => `${p.name}: ₹${p.price}`), services: store.db.services.map((s) => `${s.name}: ₹${s.price}`), trainers: store.db.trainers.map((t) => t.full_name) } });
      if (res.ok && res.data?.text) reply = res.data.text;
    }
    if (!reply) {
      const q = msg.toLowerCase();
      if (q.includes('plan') || q.includes('price')) reply = `Live plans: ${store.db.membership_plans.slice(0, 4).map((p) => `${p.name} (${money(p.price)})`).join(', ')}. Toggle Annual for 20% off!`;
      else if (q.includes('service') || q.includes('steam') || q.includes('yoga')) reply = `Active club services: ${store.db.services.filter((s) => s.status === 'active').map((s) => `${s.name} (${money(s.price)})`).join(', ')}.`;
      else if (q.includes('trainer') || q.includes('coach')) reply = `Certified coaches: ${store.db.trainers.map((t) => `${t.full_name} (${t.specialization})`).join(' · ')}.`;
      else reply = 'Timings: Mon–Sat 5:30 AM – 10:30 PM, Sun 7 AM – 2 PM. Ask about Plans, Services, or Trainers!';
    }
    setTimeout(() => { body.innerHTML += `<div class="chat-msg bot">${esc(reply)}</div>`; body.scrollTop = body.scrollHeight; }, 220);
  };
}
async function boot() {
  applyTheme(); setLang(getLang()); initPWA('./service-worker.js'); initEvents();
  document.getElementById('sandboxNotice')?.classList.toggle('hidden', isSupabaseConfigured());
  await refreshData(); initAnimations(); if (window.lucide) window.lucide.createIcons();
  subscribeRealtime(() => refreshData().catch((err) => showToast(err.message, 'error')));
}
boot().catch((err) => { document.getElementById('preloader')?.classList.add('done'); showToast(err.message, 'error'); });
