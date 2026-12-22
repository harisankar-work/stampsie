/* Light or dark, for every page. It runs before the page is drawn, so the wrong colours never flash. It is a file of its own because the security policy forbids scripts inside the page. */
(() => {
  const KEY = 'daakbook-theme', root = document.documentElement, night = matchMedia('(prefers-color-scheme: dark)');
  const device = () => (night.matches ? 'dark' : 'light');
  let chosen = null;
  const read = () => { try { const t = localStorage.getItem(KEY); chosen = t === 'light' || t === 'dark' ? t : null; } catch { /* storage blocked */ } };
  const show = () => {
    const theme = chosen ?? device(), bar = document.querySelector('meta[name=theme-color]');
    root.dataset.theme = theme;
    if (bar) bar.content = bar.dataset[theme];
    dispatchEvent(new Event('themechange'));
  };
  read(); show();
  night.addEventListener('change', show);
  addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) { read(); show(); } });
  addEventListener('pageshow', (e) => { if (e.persisted) { read(); show(); } });
  /* Choosing what the device already shows goes back to following the device. */
  addEventListener('themepick', (e) => {
    chosen = e.detail === device() ? null : e.detail;
    try { if (chosen) localStorage.setItem(KEY, chosen); else localStorage.removeItem(KEY); } catch { /* storage blocked */ }
    show();
  });
})();
