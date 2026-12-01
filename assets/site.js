/* NetLens Playground: shared page script (service worker, extension check, copy buttons). */
(() => {
  'use strict';
  const root = document.documentElement.dataset.root || './';
  const rootUrl = new URL(root, location.href);
  const NL = (window.NL = window.NL || {});
  NL.root = rootUrl.href;
  NL.api = (path) => new URL('api/' + path.replace(/^\//, ''), rootUrl).href;
  NL.reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ------------------------------------------------------- service worker
  NL.swReady = (async () => {
    if (!('serviceWorker' in navigator)) return false;
    try {
      await navigator.serviceWorker.register(new URL('sw.js', rootUrl).href, { scope: rootUrl.pathname });
      const ready = await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 8000))]);
      if (!ready) return false;
      if (!navigator.serviceWorker.controller) {
        // First visit: wait for the worker to claim this page.
        await new Promise((resolve) => {
          const t = setTimeout(resolve, 3000);
          navigator.serviceWorker.addEventListener('controllerchange', () => { clearTimeout(t); resolve(); }, { once: true });
        });
      }
      if (!navigator.serviceWorker.controller && !sessionStorage.getItem('nl-sw-reloaded')) {
        sessionStorage.setItem('nl-sw-reloaded', '1');
        location.reload();
        return false;
      }
      return !!navigator.serviceWorker.controller;
    } catch (err) {
      console.warn('[playground] service worker unavailable:', err && err.message);
      return false;
    }
  })();

  // ------------------------------------------------------- NetLens detection
  // NetLens's page script sets window.__netlens_installed at document_start.
  NL.extensionActive = () => window.__netlens_installed === true;
  NL.extensionChecked = new Promise((resolve) => {
    const check = () => setTimeout(() => resolve(NL.extensionActive()), 300);
    if (document.readyState === 'complete') check();
    else window.addEventListener('load', check, { once: true });
  });
  NL.extensionChecked.then((active) => {
    document.documentElement.dataset.netlens = active ? 'on' : 'off';
    document.querySelectorAll('[data-ext-status]').forEach((el) => {
      el.classList.toggle('ok', active);
      el.classList.toggle('warn', !active);
      el.textContent = active ? 'NetLens active' : 'NetLens not detected';
    });
    const banner = document.getElementById('ext-banner');
    if (banner) banner.hidden = active;
  });

  // ------------------------------------------------------- copy buttons
  NL.copy = async (text, btn) => {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch {}
      ta.remove();
    }
    if (btn) {
      const label = btn.dataset.label || btn.textContent;
      btn.dataset.label = label;
      btn.textContent = ok ? 'Copied' : 'Press Ctrl+C';
      setTimeout(() => { btn.textContent = label; }, 1400);
    }
    return ok;
  };
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-copy]');
    if (!btn) return;
    const target = document.getElementById(btn.dataset.copy);
    if (target) NL.copy(target.textContent.trim(), btn);
  });

  // Footer year
  document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });
})();
