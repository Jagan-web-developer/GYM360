export const GOAL_WORKOUTS = {
  gain: {
    title: 'Weight Gain Workouts',
    intro: 'Strength-focused exercise examples. Click any workout card below to watch its live AI form animation & steps.',
    items: [
      { id: 'squats', name: 'Squats', desc: 'Targets legs and glutes', meta: '4 sets × 8–10 reps · Quads & Glutes', steps: ['Stand feet shoulder-width apart with barbell resting across upper traps.', 'Push hips back and bend knees until thighs reach parallel while keeping chest up.', 'Drive through mid-foot and heels to return to standing lockout.'] },
      { id: 'deadlifts', name: 'Deadlifts', desc: 'Works posterior chain', meta: '4 sets × 5–6 reps · Hamstrings, Glutes & Back', steps: ['Stand with mid-foot under the barbell and grip just outside your knees.', 'Brace core, flatten your back, and push the floor away as bar slides up shins.', 'Lock hips and knees tall at the top, then hinge hips back to lower safely.'] },
      { id: 'bench', name: 'Bench Press', desc: 'Targets chest and triceps', meta: '4 sets × 8–10 reps · Chest, Shoulders & Triceps', steps: ['Lie flat on bench with shoulder blades pinched together and feet planted.', 'Lower the barbell with control to mid-chest with elbows angled ~45°.', 'Press explosively straight up until arms lock out.'] },
      { id: 'pullups', name: 'Pull-ups', desc: 'Works back and arms', meta: '3 sets × 6–10 reps · Lats & Biceps', steps: ['Grip the overhead bar slightly wider than shoulder-width, arms fully extended.', 'Pull shoulder blades down and drive elbows toward ribs until chin clears bar.', 'Lower slowly with control back to a full dead hang.'] },
      { id: 'shoulder', name: 'Shoulder Press', desc: 'Targets shoulders', meta: '3 sets × 8–12 reps · Deltoids & Triceps', steps: ['Hold bar or dumbbells at collarbone height with core braced and glutes tight.', 'Press weight vertically overhead until arms are straight beside your ears.', 'Lower slowly back to shoulder level without arching your lower back.'] },
      { id: 'lunges', name: 'Lunges', desc: 'Works legs and balance', meta: '3 sets × 10 reps/leg · Quads & Glutes', steps: ['Step one foot forward cleanly while keeping torso upright.', 'Lower back knee toward the floor until both knees form ~90° angles.', 'Push firmly through the front heel to return to start and switch sides.'] },
      { id: 'rows', name: 'Dumbbell Rows', desc: 'Targets upper back', meta: '3 sets × 10–12 reps · Lats & Rhomboids', steps: ['Hinge forward ~45° with a flat back and dumbbell hanging straight down.', 'Pull elbow up toward your hip, squeezing your back at the top.', 'Lower the dumbbell under control for a full stretch.'] },
      { id: 'hipthrust', name: 'Hip Thrusts', desc: 'Targets glutes', meta: '4 sets × 10–12 reps · Glutes & Hamstrings', steps: ['Rest upper back against a bench with barbell padded over hip crease.', 'Drive through heels to lift hips until torso is parallel to the floor.', 'Pause and squeeze glutes at the top, then lower smoothly.'] }
    ]
  },
  loss: {
    title: 'Weight Loss Workouts',
    intro: 'Cardio and full-body conditioning examples. Click any workout card below to watch its live AI form animation & steps.',
    items: [
      { id: 'walking', name: 'Brisk Walking', desc: 'Low-impact cardio', meta: '30–45 mins · Steady Fat-Burn Zone', steps: ['Maintain tall posture with relaxed shoulders and gaze forward.', 'Swing bent arms rhythmically from shoulders to set a brisk pace.', 'Roll smoothly from heel to toe with quick, consistent strides.'] },
      { id: 'jogging', name: 'Jogging', desc: 'Cardiovascular endurance', meta: '20–35 mins · Endurance & Stamina', steps: ['Lean very slightly forward from the ankles while keeping torso tall.', 'Land softly mid-foot beneath your center of mass.', 'Keep arms bent ~90° swinging smoothly front-to-back.'] },
      { id: 'cycling', name: 'Cycling', desc: 'Low-impact cardio', meta: '25–40 mins · Legs & Heart Rate', steps: ['Adjust saddle so knee has a slight bend at the bottom of the pedal stroke.', 'Keep upper body relaxed with light grip on handlebars.', 'Maintain smooth circular pedal cadence (70–90 RPM).'] },
      { id: 'jumprope', name: 'Jump Rope', desc: 'Cardio and coordination', meta: '10–15 mins intervals · Full Body', steps: ['Keep elbows tucked near ribs and turn rope using small wrist circles.', 'Jump just 1–2 inches off the floor on the balls of your feet.', 'Land softly with slightly bent knees to absorb impact.'] },
      { id: 'burpees', name: 'Burpees', desc: 'Full-body conditioning', meta: '4 rounds × 10–12 reps · High Calorie Burn', steps: ['Drop into a squat and place both hands firmly on the floor.', 'Kick feet back into a tight plank, then snap feet back toward hands.', 'Explode upward into a vertical jump and land softly.'] },
      { id: 'climbers', name: 'Mountain Climbers', desc: 'Core and cardio', meta: '4 rounds × 30–40s · Core & Conditioning', steps: ['Start in a strong high-plank with wrists directly under shoulders.', 'Drive one knee rapidly toward your chest while keeping hips level.', 'Switch legs quickly in a smooth running rhythm without bouncing hips.'] },
      { id: 'swimming', name: 'Swimming', desc: 'Full-body low-impact exercise', meta: '25–40 mins · Joint-Friendly Cardio', steps: ['Keep body streamlined and horizontal near the water surface.', 'Alternate long freestyle arm pulls while rotating shoulders smoothly.', 'Maintain a steady flutter kick from the hips, exhaling steadily underwater.'] },
      { id: 'hiit', name: 'HIIT', desc: 'Intervals of effort and recovery', meta: '15–20 mins · 30s Effort / 30s Rest', steps: ['Perform explosive jumping jacks or high-effort bursts for 30 seconds.', 'Keep core engaged and breathe rhythmically through each interval.', 'Recover with slow marching or deep breaths for 30 seconds before next round.'] }
    ]
  }
};

export class MotionStudioController {
  constructor() {
    this.activeGoalType = 'gain'; this.activeWorkoutIdx = 0; this.demoPlaying = true; this.demoSpeed = 1;
    this.demoTime = 0; this.demoLastTs = 0; this.demoRaf = null; this.lastRepCycle = -1; this.lastSpokenPhase = '';
    this.layers = { atlas: true, angles: false, heat: false, trail: false, voice: false };
  }
  getCycleDuration(id) { return id === 'burpees' ? 2.8 : ['walking', 'jogging', 'cycling', 'climbers', 'swimming', 'jumprope'].includes(id) ? 1.4 : 2.2; }
  lerp(a, b, t) { return a + (b - a) * t; }
  smooth01(x) { return 0.5 - 0.5 * Math.cos(Math.PI * 2 * x); }
  showGoal(type, openModalFn) {
    this.activeGoalType = type; const data = GOAL_WORKOUTS[type];
    document.getElementById('goalTitle').textContent = data.title; document.getElementById('goalIntro').textContent = data.intro;
    this.renderGoalWorkoutList(); this.selectWorkout(type, 0); if (openModalFn) openModalFn('goalModal');
  }
  renderGoalWorkoutList() {
    const items = GOAL_WORKOUTS[this.activeGoalType].items, container = document.getElementById('workoutList'); if (!container) return;
    container.innerHTML = items.map((item, idx) => `<div class="workout clickable ${idx === this.activeWorkoutIdx ? 'active' : ''}" data-workout-idx="${idx}"><div><b>${item.name}</b><small>${item.desc}</small></div><span class="demo-pill">${idx === this.activeWorkoutIdx ? '▶ Playing' : '▶ Demo'}</span></div>`).join('');
    container.querySelectorAll('[data-workout-idx]').forEach((el) => { el.onclick = () => this.selectWorkout(this.activeGoalType, Number(el.dataset.workoutIdx)); });
  }
  selectWorkout(type, idx) {
    this.activeGoalType = type; this.activeWorkoutIdx = idx; const w = GOAL_WORKOUTS[type].items[idx];
    document.getElementById('demoWorkoutName').textContent = w.name; document.getElementById('demoWorkoutMeta').textContent = w.meta;
    document.getElementById('demoStepsList').innerHTML = w.steps.map((s, i) => `<li><b>${i + 1}.</b><span>${s}</span></li>`).join('');
    this.renderGoalWorkoutList(); this.demoTime = 0; this.lastRepCycle = -1; this.lastSpokenPhase = ''; this.demoPlaying = true;
    const playBtn = document.getElementById('demoPlayBtn'); if (playBtn) playBtn.textContent = '❚❚ Pause'; this.start();
  }
  togglePlay() {
    this.demoPlaying = !this.demoPlaying; const playBtn = document.getElementById('demoPlayBtn');
    if (playBtn) playBtn.textContent = this.demoPlaying ? '❚❚ Pause' : '▶ Play';
    if (this.demoPlaying) { this.demoLastTs = performance.now(); this.start(); } else this.renderFrame(this.demoTime);
  }
  setSpeed(spd, btn) { this.demoSpeed = spd; document.querySelectorAll('.speed-btn').forEach((b) => b.classList.remove('active')); if (btn) btn.classList.add('active'); }
  toggleLayer(key, btn) { this.layers[key] = !this.layers[key]; if (btn) btn.classList.toggle('active', this.layers[key]); if (key === 'voice' && !this.layers.voice && 'speechSynthesis' in window) window.speechSynthesis.cancel(); this.renderFrame(this.demoTime); }
  scrub(val) { const w = GOAL_WORKOUTS[this.activeGoalType].items[this.activeWorkoutIdx]; this.demoPlaying = false; const playBtn = document.getElementById('demoPlayBtn'); if (playBtn) playBtn.textContent = '▶ Play'; this.demoTime = (Number(val) / 100) * this.getCycleDuration(w.id); this.renderFrame(this.demoTime); }
  start() {
    if (this.demoRaf) cancelAnimationFrame(this.demoRaf); this.demoLastTs = performance.now();
    const tick = (now) => {
      const modal = document.getElementById('goalModal'); if (modal && !modal.classList.contains('show')) return;
      const dt = Math.min((now - this.demoLastTs) / 1000, 0.05); this.demoLastTs = now;
      if (this.demoPlaying) this.demoTime += dt * this.demoSpeed; this.renderFrame(this.demoTime); this.demoRaf = requestAnimationFrame(tick);
    };
    this.demoRaf = requestAnimationFrame(tick);
  }
  stop() { if (this.demoRaf) { cancelAnimationFrame(this.demoRaf); this.demoRaf = null; } if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }
  computePose(id, t, cycleDur, cx, floorY) {
    const lerp = this.lerp, smooth01 = this.smooth01, normT = ((t % cycleDur) + cycleDur) % cycleDur, phaseRaw = normT / cycleDur, osc = smooth01(phaseRaw);
    const segs = [], joints = [], feet = [], hands = [];
    let hd = [cx, 60, 13], headDir = 1, phaseLabel = 'CONTROLLED MOTION', cue = 'Keep your core braced and move with steady control.', breath = phaseRaw < 0.5 ? 'INHALE' : 'EXHALE', tension = osc, angle = null, force = null, prop = null, shadowScale = 1;
    if (id === 'squats') {
      phaseLabel = phaseRaw < 0.5 ? '1. ECCENTRIC — LOWER' : '2. CONCENTRIC — DRIVE UP'; cue = phaseRaw < 0.5 ? 'Sit hips back, chest tall, knees tracking over toes.' : 'Drive hard through mid-foot and squeeze glutes at lockout.';
      const hip = [cx - osc * 26, lerp(136, 174, osc)], knee = [cx + 14 + osc * 20, lerp(180, 182, osc)], foot = [cx - 4, floorY - 5], sh = [cx + osc * 12, hip[1] - lerp(58, 48, osc)], elb = [sh[0] - 12, sh[1] + 20]; hd = [sh[0] + 6, sh[1] - 20, 13];
      segs.push([foot, knee, 6, 8, 0.25, 'front', 'calf'], [knee, hip, 9, 12, 0.4 + osc * 0.6, 'front', 'thigh'], [hip, sh, 11, 14, 0.35, 'front', 'torso'], [sh, elb, 7, 5.5, 0.2, 'front', 'skin'], [elb, [sh[0] - 3, sh[1] - 2], 5.5, 4.5, 0.1, 'front', 'skin']);
      feet.push([foot, 1]); joints.push(hip, knee, sh); prop = { type: 'barbell', p1: [sh[0] - 34, sh[1] - 5], p2: [sh[0] + 26, sh[1] - 5], r: 14 }; angle = { pivot: knee, a: foot, b: hip }; shadowScale = 1 + osc * 0.25;
    } else if (id === 'deadlifts') {
      phaseLabel = phaseRaw < 0.5 ? '1. HIP HINGE DOWN' : '2. PULL TO LOCKOUT'; cue = phaseRaw < 0.5 ? 'Keep barbell close to shins with a neutral spine.' : 'Push the floor away and lock hips tall without leaning back.';
      const hip = [cx - osc * 32, lerp(136, 152, osc)], knee = [cx + 5 + osc * 12, 180], foot = [cx + 2, floorY - 5], sh = [lerp(cx + 2, cx + 30, osc), lerp(78, 124, osc)], hand = [cx + 20, lerp(142, floorY - 15, osc)]; hd = [sh[0] + 10, sh[1] - 16, 13];
      segs.push([foot, knee, 6, 8, 0.3, 'front', 'calf'], [knee, hip, 9, 12, 0.45 + osc * 0.55, 'front', 'thigh'], [hip, sh, 11, 14, 0.5 + osc * 0.5, 'front', 'torso'], [sh, hand, 6.5, 5, 0.3, 'front', 'skin']);
      feet.push([foot, 1]); hands.push([hand, false]); joints.push(hip, knee, sh, hand); prop = { type: 'barbell', p1: [hand[0] - 30, hand[1]], p2: [hand[0] + 30, hand[1]], r: 16 }; angle = { pivot: hip, a: knee, b: sh };
    } else if (id === 'bench') {
      phaseLabel = phaseRaw < 0.5 ? '1. LOWER DUMBBELLS TO CHEST' : '2. PRESS & SQUEEZE CHEST'; cue = phaseRaw < 0.5 ? 'Lower dumbbells wide with elbows at ~45°; feel a full chest stretch.' : 'Press dumbbells up and slightly inward while squeezing pectorals.';
      const hip = [cx + 22, 144], sh = [cx - 26, 174], shL = [sh[0] - 14, sh[1] - 10], shR = [sh[0] + 12, sh[1] + 10], kL = [cx + 50, 118], fL = [cx + 66, 134], kR = [cx + 70, 148], fR = [cx + 68, 176], press = 1 - osc;
      const hL = [lerp(shL[0] - 18, shL[0] - 2, press), lerp(shL[1] - 30, shL[1] - 66, press)], hR = [lerp(shR[0] + 16, shR[0] + 6, press), lerp(shR[1] - 24, shR[1] - 62, press)], eL = [lerp(shL[0] - 26, shL[0] - 10, press), lerp(shL[1] - 4, shL[1] - 34, press)], eR = [lerp(shR[0] + 24, shR[0] + 12, press), lerp(shR[1] + 8, shR[1] - 28, press)];
      hd = [sh[0] - 24, sh[1] + 16, 13]; headDir = -1;
      segs.push([fL, kL, 5.5, 7.5, 0.1, 'back', 'calf'], [kL, [hip[0] - 4, hip[1] - 6], 8, 10, 0.1, 'back', 'thigh'], [shL, eL, 8, 6, 0.45 + osc * 0.45, 'back', 'skin'], [eL, hL, 6, 4.5, 0.25, 'back', 'skin'], [hip, sh, 12, 16, 0.75 + (1 - osc) * 0.25, 'front', 'torso'], [fR, kR, 5.5, 7.5, 0.15, 'front', 'calf'], [kR, [hip[0] + 6, hip[1] + 6], 8.5, 11, 0.15, 'front', 'thigh'], [shR, eR, 8, 6, 0.5 + osc * 0.5, 'front', 'skin'], [eR, hR, 6, 4.5, 0.3, 'front', 'skin']);
      feet.push([fL, 1], [fR, 1]); joints.push(shR, eR, hR); angle = { pivot: eR, a: shR, b: hR }; shadowScale = 1.25;
    } else if (id === 'pullups') {
      phaseLabel = phaseRaw < 0.5 ? '1. PULL CHIN OVER BAR' : '2. CONTROLLED DESCENT'; cue = phaseRaw < 0.5 ? 'Pull elbows down toward ribs and squeeze your lats.' : 'Lower slowly to a full dead hang without swinging.'; breath = phaseRaw < 0.5 ? 'EXHALE' : 'INHALE'; headDir = 0;
      const pullY = lerp(0, 50, osc), shY = 108 - pullY, hipY = 160 - pullY, handL = [cx - 34, 46], handR = [cx + 34, 46], shL = [cx - 17, shY], shR = [cx + 17, shY], elbL = [cx - 36 - osc * 12, lerp(78, 98, osc)], elbR = [cx + 36 + osc * 12, lerp(78, 98, osc)]; hd = [cx, shY - 19, 12];
      segs.push([shL, elbL, 7, 5.5, 0.4 + osc * 0.6, 'front', 'skin'], [elbL, handL, 5.5, 4.5, 0.35, 'front', 'skin'], [shR, elbR, 7, 5.5, 0.4 + osc * 0.6, 'front', 'skin'], [elbR, handR, 5.5, 4.5, 0.35, 'front', 'skin'], [[cx, hipY], [cx, shY], 11, 14, 0.4 + osc * 0.5, 'front', 'torso'], [[cx - 7, hipY], [cx - 8, hipY + 26], 9, 7.5, 0.15, 'front', 'thigh'], [[cx - 8, hipY + 26], [cx - 8, hipY + 50], 7, 5.5, 0.15, 'front', 'calf'], [[cx + 7, hipY], [cx + 8, hipY + 26], 9, 7.5, 0.15, 'front', 'thigh'], [[cx + 8, hipY + 26], [cx + 8, hipY + 50], 7, 5.5, 0.15, 'front', 'calf']);
      feet.push([[cx - 8, hipY + 50], -1], [[cx + 8, hipY + 50], 1]); hands.push([handL, false], [handR, false]); joints.push(shL, shR, elbL, elbR); prop = { type: 'pullupBar', y: 46 }; angle = { pivot: elbR, a: shR, b: handR }; shadowScale = 0.7;
    } else if (id === 'shoulder') {
      phaseLabel = phaseRaw < 0.5 ? '1. PRESS OVERHEAD' : '2. LOWER TO CLAVICLE'; cue = phaseRaw < 0.5 ? 'Brace abs & glutes; press vertically without arching lower back.' : 'Lower bar smoothly to upper chest while keeping elbows slightly forward.'; breath = phaseRaw < 0.5 ? 'EXHALE' : 'INHALE'; headDir = 0;
      const hip = [cx, 146], sh = [cx, 92], handY = lerp(92, 42, osc), elbL = [cx - 26, lerp(116, 68, osc)], elbR = [cx + 26, lerp(116, 68, osc)]; hd = [cx, 68, 12];
      segs.push([[cx - 10, floorY - 5], [cx - 8, 182], 5.5, 7.5, 0.15, 'front', 'calf'], [[cx - 8, 182], [cx - 7, hip[1]], 7.5, 10, 0.15, 'front', 'thigh'], [[cx + 10, floorY - 5], [cx + 8, 182], 5.5, 7.5, 0.15, 'front', 'calf'], [[cx + 8, 182], [cx + 7, hip[1]], 7.5, 10, 0.15, 'front', 'thigh'], [hip, sh, 11, 14, 0.3, 'front', 'torso'], [[cx - 13, sh[1]], elbL, 7, 5.5, 0.4 + osc * 0.6, 'front', 'skin'], [elbL, [cx - 22, handY], 5.5, 4.5, 0.35 + osc * 0.4, 'front', 'skin'], [[cx + 13, sh[1]], elbR, 7, 5.5, 0.4 + osc * 0.6, 'front', 'skin'], [elbR, [cx + 22, handY], 5.5, 4.5, 0.35 + osc * 0.4, 'front', 'skin']);
      feet.push([[cx - 10, floorY - 5], -1], [[cx + 10, floorY - 5], 1]); hands.push([[cx - 22, handY], false], [[cx + 22, handY], false]); joints.push(sh, elbR, [cx + 22, handY]); prop = { type: 'barbell', p1: [cx - 50, handY], p2: [cx + 50, handY], r: 10 }; angle = { pivot: elbR, a: [cx + 13, sh[1]], b: [cx + 22, handY] };
    } else if (id === 'lunges') {
      phaseLabel = phaseRaw < 0.5 ? '1. SPLIT SQUAT DOWN' : '2. DRIVE THROUGH FRONT HEEL'; cue = phaseRaw < 0.5 ? 'Keep torso upright and lower back knee gently toward the floor.' : 'Push firmly through the front heel back to standing.';
      const drop = osc * 38, hip = [cx, 138 + drop], sh = [cx, 84 + drop], fKnee = [cx + 28, 174 + drop * 0.4], fFoot = [cx + 36, floorY - 5], bKnee = [cx - 24, 180 + drop * 0.9], bFoot = [cx - 46, floorY - 5]; hd = [cx + 2, 62 + drop, 13];
      segs.push([bFoot, bKnee, 5.5, 7.5, 0.25, 'back', 'calf'], [bKnee, hip, 8, 11, 0.35, 'back', 'thigh'], [fFoot, fKnee, 6, 8, 0.3, 'front', 'calf'], [fKnee, hip, 9, 12, 0.45 + osc * 0.55, 'front', 'thigh'], [hip, sh, 11, 14, 0.25, 'front', 'torso'], [sh, [cx - 12, sh[1] + 38], 6, 4.5, 0.1, 'front', 'skin']);
      feet.push([bFoot, 1], [fFoot, 1]); hands.push([[cx - 12, sh[1] + 38], false]); joints.push(hip, fKnee, bKnee); angle = { pivot: fKnee, a: fFoot, b: hip };
    } else if (id === 'rows') {
      phaseLabel = phaseRaw < 0.5 ? '1. PULL ELBOW TO HIP' : '2. FULL LAT STRETCH'; cue = phaseRaw < 0.5 ? 'Squeeze your shoulder blade back toward your spine.' : 'Lower the dumbbell slowly without twisting your torso.'; breath = phaseRaw < 0.5 ? 'EXHALE' : 'INHALE';
      const hip = [cx - 26, 146], sh = [cx + 24, 114], knee = [cx - 14, 184], foot = [cx - 20, floorY - 5], elbow = [sh[0] - lerp(4, 26, osc), lerp(148, 106, osc)], hand = [sh[0] + 4, lerp(180, 136, osc)]; hd = [cx + 46, 100, 13];
      segs.push([foot, knee, 6, 8, 0.2, 'front', 'calf'], [knee, hip, 9, 12, 0.25, 'front', 'thigh'], [hip, sh, 11, 14, 0.45 + osc * 0.4, 'front', 'torso'], [sh, elbow, 7.5, 6, 0.4 + osc * 0.6, 'front', 'skin'], [elbow, hand, 6, 4.5, 0.3, 'front', 'skin']);
      feet.push([foot, 1]); hands.push([hand, false]); joints.push(sh, elbow, hand); angle = { pivot: elbow, a: sh, b: hand };
    } else if (id === 'hipthrust') {
      phaseLabel = phaseRaw < 0.5 ? '1. THRUST HIPS TO BRIDGE' : '2. CONTROLLED LOWER'; cue = phaseRaw < 0.5 ? 'Tuck chin slightly, drive through heels, and pause at horizontal.' : 'Keep ribs down and lower hips smoothly without bouncing.'; breath = phaseRaw < 0.5 ? 'EXHALE' : 'INHALE';
      const sh = [cx - 48, 158], hip = [cx + 4, lerp(204, 158, osc)], knee = [cx + 54, 162], foot = [cx + 60, floorY - 5]; hd = [cx - 66, 142, 12.5];
      segs.push([hip, sh, 11, 14, 0.4 + osc * 0.6, 'front', 'torso'], [hip, knee, 11, 9, 0.45 + osc * 0.55, 'front', 'thigh'], [knee, foot, 8, 6, 0.3, 'front', 'calf']);
      feet.push([foot, 1]); joints.push(hip, knee, sh); prop = { type: 'benchBar', bx: cx - 94, by: 160, bw: 50, bar1: [hip[0] - 4, hip[1] - 12], bar2: [hip[0] + 4, hip[1] + 12], tall: true }; angle = { pivot: hip, a: sh, b: knee };
    } else if (id === 'walking' || id === 'jogging') {
      const fast = id === 'jogging'; phaseLabel = fast ? 'RHYTHMIC JOGGING STRIDE' : 'BRISK CARDIO PACE'; cue = fast ? 'Land softly mid-foot beneath your hips with relaxed 90° arms.' : 'Roll smoothly heel-to-toe and swing bent arms cleanly.';
      const s = Math.sin(phaseRaw * Math.PI * 2), bounce = Math.abs(s) * (fast ? 11 : 4), hip = [cx, (fast ? 140 : 136) - bounce], sh = [cx + (fast ? 12 : 4), hip[1] - 54]; hd = [sh[0] + 4, sh[1] - 20, 12.5];
      const f1 = [cx + s * (fast ? 38 : 26), floorY - 5 - Math.max(0, s) * (fast ? 22 : 7)], f2 = [cx - s * (fast ? 38 : 26), floorY - 5 - Math.max(0, -s) * (fast ? 22 : 7)];
      const k1 = [(hip[0] + f1[0]) / 2 + 12, (hip[1] + f1[1]) / 2 - (fast ? 10 : 3)], k2 = [(hip[0] + f2[0]) / 2 + 12, (hip[1] + f2[1]) / 2 - (fast ? 10 : 3)], h1 = [sh[0] - s * (fast ? 28 : 20), sh[1] + 30], h2 = [sh[0] + s * (fast ? 28 : 20), sh[1] + 30];
      segs.push([hip, k2, 10, 7.5, 0.35, 'back', 'thigh'], [k2, f2, 7.5, 5.5, 0.25, 'back', 'calf'], [sh, h2, 6, 4.5, 0.2, 'back', 'skin'], [hip, k1, 10, 7.5, 0.65, 'front', 'thigh'], [k1, f1, 7.5, 5.5, 0.45, 'front', 'calf'], [hip, sh, 11, 14, 0.35, 'front', 'torso'], [sh, h1, 6.5, 4.5, 0.3, 'front', 'skin']);
      feet.push([f2, 1], [f1, 1]); hands.push([h1, false]); joints.push(hip, k1, sh); tension = 0.45 + Math.abs(s) * 0.45; angle = { pivot: k1, a: hip, b: f1 }; shadowScale = 1 - (bounce / 60);
    } else if (id === 'cycling') {
      phaseLabel = 'CIRCULAR CADENCE STROKE'; cue = 'Keep shoulders relaxed and push/pull smoothly through all 360°.';
      const crank = [cx + 12, 188], r = 20, ang = phaseRaw * Math.PI * 2, hip = [cx - 26, 134], sh = [cx + 18, 102]; hd = [cx + 32, 80, 12.5];
      const p1 = [crank[0] + Math.cos(ang) * r, crank[1] + Math.sin(ang) * r], p2 = [crank[0] - Math.cos(ang) * r, crank[1] - Math.sin(ang) * r], k1 = [cx + 10 + Math.cos(ang) * 9, 152 + Math.sin(ang) * 11], k2 = [cx + 10 - Math.cos(ang) * 9, 152 - Math.sin(ang) * 11];
      segs.push([hip, k2, 10, 7.5, 0.3, 'back', 'thigh'], [k2, p2, 7.5, 5.5, 0.2, 'back', 'calf'], [hip, k1, 10, 7.5, 0.8, 'front', 'thigh'], [k1, p1, 7.5, 5.5, 0.5, 'front', 'calf'], [hip, sh, 11, 14, 0.3, 'front', 'torso'], [sh, [cx + 42, 122], 6.5, 4.5, 0.25, 'front', 'skin']);
      feet.push([p2, 1], [p1, 1]); hands.push([[cx + 42, 122], false]); joints.push(hip, k1, p1); prop = { type: 'bike', cx, crank }; angle = { pivot: k1, a: hip, b: p1 }; tension = 0.55 + Math.abs(Math.sin(ang)) * 0.4;
    } else if (id === 'jumprope') {
      phaseLabel = osc > 0.4 ? 'LIGHT BALL-OF-FOOT HOP' : 'SOFT KNEE ABSORB'; cue = 'Turn rope with small wrist circles; jump just 1–2 inches off the floor.'; headDir = 0;
      const jumpY = osc * 24, hip = [cx, 146 - jumpY], sh = [cx, 94 - jumpY], fY = floorY - 5 - jumpY, kY = (hip[1] + fY) / 2; hd = [cx, 70 - jumpY, 12.5];
      segs.push([[cx - 9, hip[1]], [cx - 10, kY], 9, 7.5, 0.4 + osc * 0.5, 'front', 'thigh'], [[cx - 10, kY], [cx - 10, fY], 7.5, 5.5, 0.4 + osc * 0.5, 'front', 'calf'], [[cx + 9, hip[1]], [cx + 10, kY], 9, 7.5, 0.4 + osc * 0.5, 'front', 'thigh'], [[cx + 10, kY], [cx + 10, fY], 7.5, 5.5, 0.4 + osc * 0.5, 'front', 'calf'], [hip, sh, 11, 14, 0.35, 'front', 'torso'], [[cx - 13, sh[1]], [cx - 34, sh[1] + 24], 6, 4.5, 0.3, 'front', 'skin'], [[cx + 13, sh[1]], [cx + 34, sh[1] + 24], 6, 4.5, 0.3, 'front', 'skin']);
      feet.push([[cx - 10, fY], -1], [[cx + 10, fY], 1]); hands.push([[cx - 34, sh[1] + 24], false], [[cx + 34, sh[1] + 24], false]); joints.push(hip, sh); prop = { type: 'rope', p1: [cx - 34, sh[1] + 24], p2: [cx + 34, sh[1] + 24], arc: Math.sin(phaseRaw * Math.PI * 2) }; shadowScale = 1 - osc * 0.35;
    } else if (id === 'burpees') {
      if (phaseRaw < 0.22) {
        phaseLabel = '1. SQUAT & PLANT HANDS'; cue = 'Squat low and plant both palms flat shoulder-width apart.';
        const k = phaseRaw / 0.22, hip = [cx - 10, lerp(140, 180, k)], sh = [cx + 6, lerp(86, 142, k)], foot = [cx - 4, floorY - 5], knee = [cx + 14, 184], hand = [cx + 22, lerp(128, floorY - 3, k)]; hd = [sh[0] + 6, sh[1] - 18, 12.5];
        segs.push([foot, knee, 6, 7.5, 0.4, 'front', 'calf'], [knee, hip, 8.5, 11, 0.7, 'front', 'thigh'], [hip, sh, 11, 14, 0.5, 'front', 'torso'], [sh, hand, 6.5, 5, 0.4, 'front', 'skin']); feet.push([foot, 1]); hands.push([hand, k > 0.7]); tension = 0.5;
      } else if (phaseRaw < 0.65) {
        phaseLabel = '2. CHEST-TO-FLOOR PRESS-UP'; cue = 'Keep body straight from heels to shoulders; lower chest smoothly and press up.';
        const sub = (phaseRaw - 0.22) / 0.43, dip = smooth01(sub), footL = [cx - 96, floorY - 8], footR = [cx - 82, floorY - 5], kneeR = [cx - 46, lerp(190, 208, dip)], hip = [cx - 14, lerp(164, 198, dip)], sh = [cx + 42, lerp(132, 190, dip)], elbL = [cx + 52, lerp(168, 182, dip)], handL = [cx + 58, floorY - 6], elbR = [cx + 38, lerp(176, 186, dip)], handR = [cx + 42, floorY - 3]; hd = [sh[0] + 22, sh[1] - 6, 13];
        segs.push([footL, [kneeR[0] - 8, kneeR[1] - 4], 5.5, 7, 0.3, 'back', 'calf'], [[kneeR[0] - 8, kneeR[1] - 4], [hip[0] - 4, hip[1] - 4], 7.5, 10, 0.4, 'back', 'thigh'], [[sh[0] + 10, sh[1] + 4], elbL, 7, 5.5, 0.6, 'back', 'skin'], [elbL, handL, 5.5, 4.5, 0.5, 'back', 'skin'], [footR, kneeR, 6, 7.5, 0.4, 'front', 'calf'], [kneeR, hip, 8.5, 11.5, 0.55, 'front', 'thigh'], [hip, sh, 11, 15, 0.85, 'front', 'torso'], [sh, elbR, 7.5, 6, 0.85, 'front', 'skin'], [elbR, handR, 6, 4.5, 0.7, 'front', 'skin']);
        feet.push([footL, 1], [footR, 1]); hands.push([handL, true], [handR, true]); joints.push(sh, elbR, hip); tension = 0.7 + dip * 0.3; shadowScale = 1.65;
      } else {
        phaseLabel = '3. EXPLOSIVE VERTICAL JUMP!'; cue = 'Snap feet forward and explode straight up, landing softly.'; breath = 'EXHALE'; headDir = 0;
        const k = Math.sin(((phaseRaw - 0.65) / 0.35) * Math.PI), jumpY = k * 46, hip = [cx, 140 - jumpY], sh = [cx, 88 - jumpY], fY = floorY - 5 - jumpY, kY = (hip[1] + fY) / 2; hd = [cx, sh[1] - 19, 12.5];
        segs.push([[cx - 9, hip[1]], [cx - 9, kY], 9, 7.5, 0.9, 'front', 'thigh'], [[cx - 9, kY], [cx - 9, fY], 7.5, 5.5, 0.8, 'front', 'calf'], [[cx + 9, hip[1]], [cx + 9, kY], 9, 7.5, 0.9, 'front', 'thigh'], [[cx + 9, kY], [cx + 9, fY], 7.5, 5.5, 0.8, 'front', 'calf'], [hip, sh, 11, 14, 0.7, 'front', 'torso'], [sh, [cx - 20, sh[1] - 36], 6, 4.5, 0.6, 'front', 'skin'], [sh, [cx + 20, sh[1] - 36], 6, 4.5, 0.6, 'front', 'skin']);
        feet.push([[cx - 9, fY], -1], [[cx + 9, fY], 1]); hands.push([[cx - 20, sh[1] - 36], false], [[cx + 20, sh[1] - 36], false]); tension = 1; shadowScale = 1 - k * 0.45;
      }
    } else if (id === 'climbers') {
      phaseLabel = phaseRaw < 0.5 ? 'DRIVE RIGHT KNEE IN' : 'DRIVE LEFT KNEE IN'; cue = 'Keep wrists stacked under shoulders and brace abs so hips stay level.';
      const s = Math.sin(phaseRaw * Math.PI * 2), sh = [cx + 46, 152], hip = [cx - 18, 168], k1 = [lerp(cx - 44, cx + 16, (s + 1) / 2), lerp(190, 174, (s + 1) / 2)], k2 = [lerp(cx - 44, cx + 16, (1 - s) / 2), lerp(190, 174, (1 - s) / 2)], f1 = [k1[0] - 24, floorY - 5], f2 = [k2[0] - 26, floorY - 7], hand = [cx + 48, floorY - 3]; hd = [sh[0] + 18, sh[1] - 8, 12];
      segs.push([hip, k2, 9, 7, 0.35, 'back', 'thigh'], [k2, f2, 7, 5, 0.25, 'back', 'calf'], [hip, k1, 9.5, 7.5, 0.85, 'front', 'thigh'], [k1, f1, 7, 5.5, 0.45, 'front', 'calf'], [hip, sh, 11, 14, 0.8, 'front', 'torso'], [sh, hand, 7, 5, 0.7, 'front', 'skin']);
      feet.push([f2, 1], [f1, 1]); hands.push([hand, true]); joints.push(sh, hip, k1); tension = 0.85; shadowScale = 1.5;
    } else if (id === 'swimming') {
      phaseLabel = 'FREESTYLE STROKE & FLUTTER KICK'; cue = 'Rotate shoulders smoothly on each reach and kick lightly from the hips.';
      const ang = phaseRaw * Math.PI * 2, kick = Math.sin(ang * 2) * 15, hip = [cx - 26, 148], sh = [cx + 30, 145], hand = [sh[0] + Math.cos(ang) * 42, sh[1] + Math.sin(ang) * 30], f1 = [cx - 82, 148 + kick], f2 = [cx - 82, 148 - kick]; hd = [cx + 54, 140, 11.5];
      segs.push([hip, [cx - 54, 148 - kick * 0.5], 8, 6.5, 0.45, 'back', 'thigh'], [[cx - 54, 148 - kick * 0.5], f2, 6.5, 4.5, 0.4, 'back', 'calf'], [hip, [cx - 54, 148 + kick * 0.5], 8.5, 7, 0.65, 'front', 'thigh'], [[cx - 54, 148 + kick * 0.5], f1, 7, 5, 0.5, 'front', 'calf'], [hip, sh, 11, 14, 0.6, 'front', 'torso'], [sh, hand, 6.5, 4.5, 0.8, 'front', 'skin']);
      feet.push([f2, 1], [f1, 1]); hands.push([hand, false]); joints.push(sh, hip); prop = { type: 'water', t }; tension = 0.7;
    } else {
      phaseLabel = osc > 0.5 ? 'EXPLOSIVE STAR JUMP' : 'SOFT RESET STANCE'; cue = 'Open arms and legs synchronously while keeping your core braced.'; headDir = 0;
      const jumpY = osc * 18, spread = osc * 38, hip = [cx, 144 - jumpY], sh = [cx, 92 - jumpY], fY = floorY - 5 - jumpY, fL = [cx - 9 - spread, fY], fR = [cx + 9 + spread, fY], kL = [(cx - 7 + fL[0]) / 2, (hip[1] + fY) / 2], kR = [(cx + 7 + fR[0]) / 2, (hip[1] + fY) / 2], hL = [cx - 20 - spread, lerp(126, 52, osc) - jumpY], hR = [cx + 20 + spread, lerp(126, 52, osc) - jumpY]; hd = [cx, 68 - jumpY, 12.5];
      segs.push([[cx - 7, hip[1]], kL, 9.5, 7.5, 0.4 + osc * 0.6, 'front', 'thigh'], [kL, fL, 7.5, 5.5, 0.4 + osc * 0.6, 'front', 'calf'], [[cx + 7, hip[1]], kR, 9.5, 7.5, 0.4 + osc * 0.6, 'front', 'thigh'], [kR, fR, 7.5, 5.5, 0.4 + osc * 0.6, 'front', 'calf'], [hip, sh, 11, 14, 0.45, 'front', 'torso'], [[cx - 11, sh[1]], hL, 6.5, 4.5, 0.4 + osc * 0.5, 'front', 'skin'], [[cx + 11, sh[1]], hR, 6.5, 4.5, 0.4 + osc * 0.5, 'front', 'skin']);
      feet.push([fL, -1], [fR, 1]); hands.push([hL, false], [hR, false]); joints.push(hip, sh); shadowScale = 1 - osc * 0.35;
    }
    return { segs, joints, feet, hands, hd, headDir, phaseLabel, cue, breath, tension, angle, force, prop, shadowScale, phaseRaw };
  }
  drawTaperedLimb(ctx, p1, p2, r1, r2, heat, isBack = false, part = 'skin') {
    const dx = p2[0] - p1[0], dy = p2[1] - p1[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, midX = (p1[0] + p2[0]) / 2, midY = (p1[1] + p2[1]) / 2, belly = ((r1 + r2) / 2) * (part === 'torso' ? 1.18 : 1.15);
    ctx.beginPath(); ctx.moveTo(p1[0] + nx * r1, p1[1] + ny * r1); ctx.quadraticCurveTo(midX + nx * belly, midY + ny * belly, p2[0] + nx * r2, p2[1] + ny * r2); ctx.arc(p2[0], p2[1], r2, Math.atan2(ny, nx), Math.atan2(-ny, -nx)); ctx.quadraticCurveTo(midX - nx * belly, midY - ny * belly, p1[0] - nx * r1, p1[1] - ny * r1); ctx.arc(p1[0], p1[1], r1, Math.atan2(-ny, -nx), Math.atan2(ny, nx)); ctx.closePath();
    const grad = ctx.createLinearGradient(midX + nx * belly, midY + ny * belly, midX - nx * belly, midY - ny * belly), activeHeat = this.layers.heat && heat >= 0.45, alpha = isBack ? 0.84 : 1;
    if (part === 'thigh') { grad.addColorStop(0, `rgba(48,86,162,${alpha})`); grad.addColorStop(0.55, `rgba(29,55,112,${alpha})`); grad.addColorStop(1, `rgba(17,34,72,${alpha})`); }
    else if (part === 'calf') { grad.addColorStop(0, `rgba(48,52,62,${alpha})`); grad.addColorStop(0.5, `rgba(22,24,30,${alpha})`); grad.addColorStop(1, `rgba(10,11,14,${alpha})`); }
    else if (activeHeat) { const k = Math.min((heat - 0.42) / 0.58, 1); grad.addColorStop(0, `rgba(255,${Math.round(this.lerp(150, 95, k))},${Math.round(this.lerp(110, 65, k))},${alpha})`); grad.addColorStop(0.55, `rgba(225,58,42,${alpha})`); grad.addColorStop(1, `rgba(145,30,22,${alpha})`); }
    else { grad.addColorStop(0, `rgba(250,214,188,${alpha})`); grad.addColorStop(0.55, `rgba(222,164,130,${alpha})`); grad.addColorStop(1, `rgba(156,98,70,${alpha})`); }
    ctx.fillStyle = grad; ctx.fill(); ctx.strokeStyle = part === 'thigh' ? 'rgba(12,24,52,0.7)' : part === 'calf' ? 'rgba(5,6,8,0.8)' : 'rgba(115,66,44,0.45)'; ctx.lineWidth = isBack ? 1 : 1.25; ctx.stroke();
  }
  drawPose(ctx, pose, isGhost = false, ghostAlpha = 0.14) {
    if (isGhost) {
      pose.segs.forEach(([p1, p2, r1, r2]) => { const dx = p2[0] - p1[0], dy = p2[1] - p1[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len; ctx.beginPath(); ctx.moveTo(p1[0] + nx * r1, p1[1] + ny * r1); ctx.lineTo(p2[0] + nx * r2, p2[1] + ny * r2); ctx.lineTo(p2[0] - nx * r2, p2[1] - ny * r2); ctx.lineTo(p1[0] - nx * r1, p1[1] - ny * r1); ctx.closePath(); ctx.fillStyle = `rgba(37,99,235,${ghostAlpha})`; ctx.fill(); });
      return;
    }
    pose.segs.filter((s) => s[5] === 'back').forEach(([p1, p2, r1, r2, heat, , part]) => this.drawTaperedLimb(ctx, p1, p2, r1, r2, heat, true, part || 'skin'));
    pose.segs.filter((s) => s[5] !== 'back').forEach(([p1, p2, r1, r2, heat, , part]) => this.drawTaperedLimb(ctx, p1, p2, r1, r2, heat, false, part || 'skin'));
    const torsoSeg = pose.segs.find((s) => s[6] === 'torso' || (s[2] >= 10 && s[3] >= 12));
    if (torsoSeg) {
      const [pHip, pTorso] = torsoSeg, radius = torsoSeg[2] + 1, dx = pTorso[0] - pHip[0], dy = pTorso[1] - pHip[1], len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, nx = -uy, ny = ux, top = [pHip[0] + ux * 10, pHip[1] + uy * 10], bot = [pHip[0] - ux * 15, pHip[1] - uy * 15];
      ctx.beginPath(); ctx.moveTo(top[0] + nx * radius, top[1] + ny * radius); ctx.lineTo(bot[0] + nx * (radius + 2), bot[1] + ny * (radius + 2)); ctx.lineTo(bot[0] - nx * (radius + 2), bot[1] - ny * (radius + 2)); ctx.lineTo(top[0] - nx * radius, top[1] - ny * radius); ctx.closePath(); ctx.fillStyle = '#1c3870'; ctx.fill();
    }
    (pose.feet || []).forEach(([pos, dir]) => { ctx.save(); ctx.translate(pos[0], pos[1]); if (dir < 0) ctx.scale(-1, 1); ctx.fillStyle = '#2563eb'; ctx.fillRect(-8, -4, 21, 7); ctx.fillStyle = '#f8fafc'; ctx.fillRect(-9, 2, 23, 3.5); ctx.restore(); });
    (pose.hands || []).forEach(([pos, onFloor]) => { ctx.save(); ctx.translate(pos[0], pos[1]); ctx.fillStyle = '#e6ac88'; ctx.beginPath(); if (onFloor) ctx.ellipse(4, 1, 9, 3.5, 0, 0, Math.PI * 2); else ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.restore(); });
    const [hx, hy, hr] = pose.hd; ctx.save(); ctx.fillStyle = '#e5a984'; ctx.beginPath(); ctx.ellipse(hx, hy, hr * 0.94, hr * 1.06, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#4b3323'; ctx.beginPath(); ctx.arc(hx, hy - 1.5, hr * 0.98, Math.PI * 0.9, Math.PI * 2.1); ctx.fill(); ctx.restore();
    if (this.layers.angles) pose.joints.forEach((p) => { ctx.fillStyle = this.layers.atlas ? '#ffffff' : '#0a0a0f'; ctx.beginPath(); ctx.arc(p[0], p[1], 4, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 1.8; ctx.stroke(); });
  }
  renderFrame(t) {
    const canvas = document.getElementById('workoutDemoCanvas'); if (!canvas) return;
    const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height, floorY = 222, cx = W / 2;
    ctx.clearRect(0, 0, W, H);
    if (this.layers.atlas) { const studioBg = ctx.createRadialGradient(W / 2, H * 0.4, 30, W / 2, H * 0.5, W * 0.7); studioBg.addColorStop(0, '#ffffff'); studioBg.addColorStop(1, '#f1f5f9'); ctx.fillStyle = studioBg; ctx.fillRect(0, 0, W, H); }
    else { ctx.fillStyle = '#0a0c0a'; ctx.fillRect(0, 0, W, H); ctx.strokeStyle = 'rgba(181,246,91,0.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(36, floorY); ctx.lineTo(W - 36, floorY); ctx.stroke(); }
    const w = GOAL_WORKOUTS[this.activeGoalType].items[this.activeWorkoutIdx], cycleDur = this.getCycleDuration(w.id), repCount = Math.floor(t / cycleDur) + 1, mainPose = this.computePose(w.id, t, cycleDur, cx, floorY);
    ctx.fillStyle = this.layers.atlas ? 'rgba(15,23,42,0.18)' : 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(cx, floorY + 2, 58 * mainPose.shadowScale, 9, 0, 0, Math.PI * 2); ctx.fill();
    if (this.layers.trail) [0.14, 0.07].forEach((lag, idx) => this.drawPose(ctx, this.computePose(w.id, Math.max(0, t - lag), cycleDur, cx, floorY), true, idx === 0 ? 0.1 : 0.18));
    if (mainPose.prop) {
      const pr = mainPose.prop;
      if (pr.type === 'pullupBar') { ctx.strokeStyle = '#52525b'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(cx - 105, pr.y); ctx.lineTo(cx + 105, pr.y); ctx.stroke(); }
      else if (pr.type === 'bike') { ctx.strokeStyle = '#334155'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx - 50, 188, 24, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(cx + 54, 188, 24, 0, Math.PI * 2); ctx.stroke(); }
      else if (pr.type === 'water') { ctx.strokeStyle = 'rgba(14,165,233,0.45)'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); for (let x = 60; x < W - 60; x += 18) { const y = 148 + i * 19 + Math.sin(x * 0.04 + pr.t * 5 + i) * 4; if (x === 60) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); } }
    }
    this.drawPose(ctx, mainPose, false);
    if (mainPose.prop) {
      const pr = mainPose.prop;
      if (pr.type === 'barbell' || pr.type === 'benchBar') { const p1 = pr.bar1 || pr.p1, p2 = pr.bar2 || pr.p2, r = pr.r || 13; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke(); [p1, p2].forEach((p) => { ctx.fillStyle = '#18181b'; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, Math.PI * 2); ctx.fill(); }); }
      else if (pr.type === 'rope') { ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(pr.p1[0], pr.p1[1]); ctx.quadraticCurveTo(cx, pr.p1[1] + pr.arc * 102, pr.p2[0], pr.p2[1]); ctx.stroke(); }
    }
    if (this.layers.angles && mainPose.angle) {
      const { pivot, a, b } = mainPose.angle, a1 = Math.atan2(a[1] - pivot[1], a[0] - pivot[0]), a2 = Math.atan2(b[1] - pivot[1], b[0] - pivot[0]);
      let diff = Math.abs(a2 - a1); if (diff > Math.PI) diff = Math.PI * 2 - diff;
      ctx.strokeStyle = 'rgba(2,132,199,0.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(pivot[0], pivot[1], 18, Math.min(a1, a2), Math.min(a1, a2) + diff); ctx.stroke();
      ctx.fillStyle = '#0369a1'; ctx.font = 'bold 11px Inter, sans-serif'; ctx.fillText(`${Math.round((diff * 180) / Math.PI)}°`, pivot[0] + 22, pivot[1] - 6);
    }
    const phaseEl = document.getElementById('demoPhaseLabel'), cueEl = document.getElementById('demoLiveCue'), breathEl = document.getElementById('demoBreathLabel'), fillEl = document.getElementById('demoTensionFill'), scrubEl = document.getElementById('demoScrubber');
    if (phaseEl) phaseEl.textContent = mainPose.phaseLabel; if (cueEl) cueEl.textContent = mainPose.cue; if (breathEl) breathEl.textContent = mainPose.breath;
    if (fillEl) fillEl.style.width = Math.round(mainPose.tension * 100) + '%'; if (scrubEl) scrubEl.value = Math.round(mainPose.phaseRaw * 100);
    if (repCount !== this.lastRepCycle) { this.lastRepCycle = repCount; const repEl = document.getElementById('demoRepLabel'); if (repEl) repEl.textContent = `Loop #${repCount}`; }
    if (this.layers.voice && this.demoPlaying && mainPose.phaseLabel !== this.lastSpokenPhase && 'speechSynthesis' in window) {
      this.lastSpokenPhase = mainPose.phaseLabel;
      if (!window.speechSynthesis.speaking) { const utter = new SpeechSynthesisUtterance(mainPose.phaseLabel.replace(/^\d+\.\s*/, '')); utter.rate = 1.1; window.speechSynthesis.speak(utter); }
    }
  }
}
