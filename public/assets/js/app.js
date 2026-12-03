import Lenis from '../vendor/lenis.mjs';
import { initChrome } from './chrome.js';
import { initReveal } from './reveal.js';
import { initStory } from './story.js';
import { initHero } from './hero.js';
import { initRail } from './rail.js';
import { initContactForm } from './contact.js';
import { initAnalytics, trackHeroProduct } from './analytics.js';

const root = document.documentElement;
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
const reduced = reducedQuery.matches;
const navHeight = () => parseFloat(getComputedStyle(root).getPropertyValue('--nav-h')) || 48;

let lenis = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.12, wheelMultiplier: 1, smoothWheel: true, autoRaf: false });
  const raf = (time) => { lenis.raf(time); requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
}

export function scrollToTarget(target, options = {}) {
  const offset = -navHeight() + 1;
  if (lenis) {
    lenis.scrollTo(target, { offset: typeof target === 'number' ? 0 : offset, duration: 1.2, easing: (t) => 1 - Math.pow(1 - t, 4), ...options });
  } else if (typeof target === 'number') {
    window.scrollTo({ top: target, behavior: 'auto' });
  } else {
    const top = target.getBoundingClientRect().top + window.scrollY + offset;
    window.scrollTo({ top, behavior: 'auto' });
  }
}

// In-page anchors: smooth scroll, keep history, move focus to the target.
document.addEventListener('click', (event) => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('a[href*="#"]');
  if (!link) return;
  const url = new URL(link.href, location.href);
  if (url.pathname !== location.pathname || !url.hash) return;
  const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
  if (!target) return;
  event.preventDefault();
  history.pushState(null, '', url.hash);
  revealUpTo(target);
  scrollToTarget(target);
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
});

window.addEventListener('popstate', () => {
  const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  scrollToTarget(target || 0);
});

// Anything the visitor jumps past should already be visible when they scroll back.
function revealUpTo(target) {
  const limit = target.getBoundingClientRect().top + window.scrollY + window.innerHeight;
  document.querySelectorAll('[data-reveal]:not(.is-in)').forEach((el) => {
    if (el.getBoundingClientRect().top + window.scrollY < limit) el.classList.add('is-in');
  });
}

initChrome();
initReveal({ reduced });
initStory();
initHero({ reduced, onProduct: trackHeroProduct });
initRail({ reduced, scrollTo: scrollToTarget });
initContactForm();
initAnalytics();

if (location.hash) {
  const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (target) {
    revealUpTo(target);
    requestAnimationFrame(() => scrollToTarget(target, { immediate: true }));
  }
}
