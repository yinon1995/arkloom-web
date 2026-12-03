// Header controls: theme, compact menu, applications dropdown and platform hint.
export function initChrome() {
  const root = document.documentElement;
  const dark = matchMedia('(prefers-color-scheme: dark)');

  const themeButton = document.querySelector('[data-theme-toggle]');
  const effective = () => root.dataset.theme || (dark.matches ? 'dark' : 'light');
  const syncTheme = () => {
    if (!themeButton) return;
    const isDark = effective() === 'dark';
    themeButton.setAttribute('aria-pressed', String(isDark));
    themeButton.setAttribute('aria-label', isDark ? 'מעבר למצב בהיר' : 'מעבר למצב כהה');
  };
  themeButton?.addEventListener('click', () => {
    const next = effective() === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('arkloom-theme', next); } catch { /* storage may be unavailable */ }
    syncTheme();
    window.dispatchEvent(new CustomEvent('arkloom:theme'));
  });
  dark.addEventListener('change', () => { syncTheme(); window.dispatchEvent(new CustomEvent('arkloom:theme')); });
  syncTheme();

  const nav = document.querySelector('[data-nav]');
  const menuButton = document.querySelector('[data-menu-toggle]');
  const setMenu = (open) => {
    nav.classList.toggle('is-open', open);
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'סגירת התפריט' : 'פתיחת התפריט');
  };
  menuButton?.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));

  const group = document.querySelector('[data-dropdown]');
  const trigger = group?.querySelector('.nav__trigger');
  let hoverTimer;
  const setDropdown = (open) => {
    if (!group) return;
    group.classList.toggle('is-open', open);
    trigger.setAttribute('aria-expanded', String(open));
  };
  trigger?.addEventListener('click', () => setDropdown(!group.classList.contains('is-open')));
  const fine = matchMedia('(hover: hover) and (min-width: 1024px)');
  group?.addEventListener('pointerenter', () => { if (fine.matches) { clearTimeout(hoverTimer); setDropdown(true); } });
  group?.addEventListener('pointerleave', () => { if (fine.matches) { clearTimeout(hoverTimer); hoverTimer = setTimeout(() => setDropdown(false), 160); } });
  document.addEventListener('click', (event) => {
    if (group && !group.contains(event.target)) setDropdown(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (group?.classList.contains('is-open')) { setDropdown(false); trigger.focus(); }
    else if (nav?.classList.contains('is-open')) { setMenu(false); menuButton.focus(); }
  });
  nav?.querySelectorAll('.nav__main a').forEach((a) => a.addEventListener('click', () => setMenu(false)));

  // Highlight the visitor's platform on download cards. Purely informational.
  const ua = navigator.userAgentData?.platform || navigator.platform || navigator.userAgent;
  const os = /mac/i.test(ua) ? 'macos' : /win/i.test(ua) ? 'windows' : null;
  if (os) document.querySelectorAll(`[data-platform="${os}"]`).forEach((card) => card.classList.add('is-yours'));
}
