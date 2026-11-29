// One aggregate entry per tab; existing authentication is used only to exclude administrators.
(() => {
  if (window.top !== window.self || !['ally-lab.pages.dev','ally-community.pages.dev','ally-community-foro.pages.dev'].includes(location.hostname)) return;
  const marker = 'ally-analytics-counted-v1';
  let pending = false;
  async function count() {
    if (pending || document.visibilityState !== 'visible' || document.prerendering || navigator.webdriver) return;
    try { if (sessionStorage.getItem(marker)) return; } catch {
      // If storage is unavailable, avoid counting same-site navigation and reloads.
      if (performance.getEntriesByType('navigation')[0]?.type === 'reload') return;
      try { if (document.referrer && new URL(document.referrer).origin === location.origin) return; } catch {}
    }
    pending = true;
    try {
      const result = await fetch('/api/analytics-visit', {method:'POST', credentials:'same-origin', referrerPolicy:'no-referrer', cache:'no-store', keepalive:true});
      if (result.ok) { try { sessionStorage.setItem(marker,'1'); } catch {} }
    } catch {} finally { pending = false; }
  }
  if (document.readyState === 'complete') void count();
  else window.addEventListener('load',count,{once:true});
  document.addEventListener('visibilitychange',count);
})();
