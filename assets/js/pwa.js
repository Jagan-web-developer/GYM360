import { showToast } from './export-utils.js';
let deferredPrompt = null;
export function initPWA(swPath = './service-worker.js') {
  if ('serviceWorker' in navigator) { window.addEventListener('load', () => { navigator.serviceWorker.register(swPath).catch(() => {}); }); }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); deferredPrompt = e;
    document.querySelectorAll('[data-install-pwa]').forEach((btn) => {
      btn.classList.remove('hidden');
      btn.onclick = async () => {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') showToast('GYM 360 installed as app!', 'success');
        deferredPrompt = null; btn.classList.add('hidden');
      };
    });
  });
}
