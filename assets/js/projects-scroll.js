/* Projects page: return to the same spot after visiting a project.
   On the Projects page, clicking a link into a project saves the scroll
   position and that card's link. Coming back (the Back to Projects button,
   the header/footer Projects links, or the browser's Back button) restores it.
   A fresh visit, or arriving from any other page, starts at the top. */
(() => {
  const KEY = 'projectsScroll';
  const FLAG = 'projectsReturn';
  const path = location.pathname.replace(/\/index\.html$/, '/');
  const isProjects = /^\/projects\/?$/.test(path);
  const isProjectPage = !isProjects && /^\/projects\/./.test(path);

  const store = (() => {
    try {
      const s = window.sessionStorage;
      s.setItem('__t', '1');
      s.removeItem('__t');
      return s;
    } catch (e) {
      return null;
    }
  })();
  if (!store) return;

  const linkPath = (a) => {
    try {
      const u = new URL(a.href, location.href);
      return u.origin === location.origin ? u.pathname.replace(/\/index\.html$/, '/') : null;
    } catch (e) {
      return null;
    }
  };

  // Inside a project: mark links back to the Projects page.
  if (isProjectPage) {
    document.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a) return;
      const p = linkPath(a);
      if (p && /^\/projects\/?$/.test(p)) {
        store.setItem(FLAG, '1');
      }
    }, true);
    return;
  }

  if (!isProjects) return;

  // On the Projects page: save where the visitor was when leaving.
  let clicked = null;
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    const p = linkPath(a);
    clicked = p && /^\/projects\/./.test(p) ? { href: p, offset: a.getBoundingClientRect().top } : null;
    if (clicked) store.setItem(KEY, JSON.stringify({ y: window.scrollY, href: clicked.href, offset: clicked.offset }));
  }, true);
  window.addEventListener('pagehide', () => {
    store.setItem(KEY, JSON.stringify(Object.assign({ y: window.scrollY }, clicked || {})));
  });

  let saved;
  try { saved = JSON.parse(store.getItem(KEY) || 'null'); } catch (e) { saved = null; }
  const nav = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {};
  const isBack = nav.type === 'back_forward';
  let fromPath = null;
  try { const r = new URL(document.referrer); if (r.origin === location.origin) fromPath = r.pathname.replace(/\/index\.html$/, '/'); } catch (e) {}
  // Came back with a Projects link from the very project that was opened from here.
  const flagged = store.getItem(FLAG) === '1' && saved && saved.href && saved.href === fromPath;
  store.removeItem(FLAG);
  if (!saved || typeof saved.y !== 'number') return;
  if (!flagged && !(isBack && !location.hash)) return;

  const root = document.documentElement;
  let userMoved = false;
  const stop = () => { userMoved = true; };
  ['wheel', 'touchmove', 'keydown', 'mousedown'].forEach((t) =>
    window.addEventListener(t, stop, { passive: true, once: true }));

  const target = () => {
    const card = saved.href &&
      Array.from(document.querySelectorAll('a[href]')).find((a) => linkPath(a) === saved.href);
    if (card && typeof saved.offset === 'number') {
      return card.getBoundingClientRect().top + window.scrollY - saved.offset;
    }
    return saved.y;
  };

  const restore = () => {
    if (userMoved) return;
    const prev = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    window.scrollTo(0, Math.max(0, target()));
    root.style.scrollBehavior = prev;
  };

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  restore();
  window.addEventListener('load', restore);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(restore);
  setTimeout(restore, 400);
  window.addEventListener('pageshow', (e) => { if (e.persisted) restore(); });
})();
