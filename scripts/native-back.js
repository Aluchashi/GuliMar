/* Included only in the Android bundle. Route back through the existing UI. */
(() => {
  'use strict';
  const cap = window.Capacitor;
  if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return;
  const app = cap.registerPlugin ? cap.registerPlugin('App') : cap.Plugins && cap.Plugins.App;
  if (!app) return;
  app.addListener('backButton', () => {
    if (window.guliOnlineBack?.()) return;
    const visible = id => {
      const el = document.getElementById(id);
      return el && !el.classList.contains('hidden') ? el : null;
    };
    const shown = id => {
      const el = document.getElementById(id);
      return el && el.offsetParent !== null ? el : null;
    };
    if (visible('tour')) { document.getElementById('tour-close')?.click(); return; }
    if (shown('setup-back')) { document.getElementById('setup-back').click(); return; }
    if (shown('mode-back')) { document.getElementById('mode-back').click(); return; }
    if (visible('modal')) { document.getElementById('modal-close')?.click(); return; }
    if (visible('first-hint')) { document.getElementById('first-hint-ok')?.click(); return; }
    if (visible('pause-screen')) { document.getElementById('resume-btn')?.click(); return; }
    const back = document.getElementById('sel-back');
    if (back && back.offsetParent !== null) { back.click(); return; }
    const menu = document.getElementById('menu-btn');
    if (menu && menu.offsetParent !== null) { menu.click(); return; }
    // The existing game handles Escape as pause during a match.
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
  }).catch(error => console.error('Back button listener failed', error));
})();
