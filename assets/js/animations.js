import { prefersReducedMotion } from './theme.js';
export function initAnimations() {
  document.addEventListener('mousemove', (e) => {
    const card = e.target.closest('.card, .kpi-card');
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    card.style.setProperty('--my', `${e.clientY - rect.top}px`);
  });
  if (prefersReducedMotion()) {
    document.querySelectorAll('[data-reveal]').forEach((el) => el.classList.add('revealed'));
    document.querySelectorAll('[data-count]').forEach((el) => { el.textContent = el.dataset.count; });
    return;
  }
  document.querySelectorAll('[data-count]').forEach((el) => {
    const target = Number(el.dataset.count || 0), start = performance.now(), dur = 900;
    const tick = (now) => {
      const p = Math.min((now - start) / dur, 1), eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased).toLocaleString('en-IN');
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const gsap = window.gsap, ScrollTrigger = window.ScrollTrigger;
  if (gsap && ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    gsap.utils.toArray('[data-reveal]').forEach((el) => {
      const dir = el.dataset.reveal, fromVars = { opacity: 0, duration: 0.65, ease: 'power3.out', clearProps: 'transform,opacity' };
      if (dir === 'left') fromVars.x = -28; else if (dir === 'right') fromVars.x = 28; else if (dir === 'zoom') fromVars.scale = 0.94; else fromVars.y = 24;
      gsap.from(el, { ...fromVars, scrollTrigger: { trigger: el, start: 'top 88%', once: true }, onComplete: () => el.classList.add('revealed') });
    });
    const hero = document.querySelector('.hero-grid');
    if (hero) gsap.from(hero.children, { opacity: 0, y: 24, stagger: 0.12, duration: 0.75, ease: 'power3.out', clearProps: 'transform,opacity' });
  } else {
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => { if (entry.isIntersecting) { entry.target.classList.add('revealed'); obs.unobserve(entry.target); } });
    }, { threshold: 0.1 });
    document.querySelectorAll('[data-reveal]').forEach((el) => obs.observe(el));
  }
}
