const THEME_KEY = 'gym360_theme';
export function getTheme() { try { return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark'; } catch { return 'dark'; } }
export function applyTheme(theme = getTheme()) {
  const isLight = theme === 'light';
  document.body.classList.toggle('light-mode', isLight);
  try { localStorage.setItem(THEME_KEY, isLight ? 'light' : 'dark'); } catch {}
  document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(isLight));
    btn.title = isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode';
  });
  return theme;
}
export function toggleTheme() { return applyTheme(getTheme() === 'light' ? 'dark' : 'light'); }
export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
