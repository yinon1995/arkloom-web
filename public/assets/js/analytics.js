import { donationUrl, eventsPath, isEvent, pageIds, productIds } from './analytics-schema.js';

const placements = [
  ['header', 'header'], ['footer', 'footer'], ['hero', '[data-hero]'],
  ['collection', '#collection'], ['lineup', '#lineup'], ['related', '#family'],
  ['studio', '.studio'], ['download', '#download'],
];

function sendEvents(events) {
  const valid = events.filter(isEvent);
  if (!valid.length) return;
  const body = new Blob([JSON.stringify(valid)], { type: 'application/json' });
  try {
    if (navigator.sendBeacon?.(eventsPath, body)) return;
    fetch(eventsPath, { method: 'POST', body, keepalive: true, credentials: 'omit' }).catch(() => {});
  } catch { /* Analytics is optional for navigation. */ }
}

export function initAnalytics() {
  const origin = document.documentElement.dataset.analyticsOrigin;
  if (!origin || origin !== location.origin || location.protocol !== 'https:') return;
  const source = location.pathname;
  if (!pageIds.includes(source)) return;

  const track = event => {
    if (!event.isTrusted || event.defaultPrevented || event.button !== (event.type === 'auxclick' ? 1 : 0)) return;
    const link = event.target?.closest?.('a[href]');
    if (!link) return;
    const placement = placements.find(([, selector]) => link.closest(selector))?.[0] ?? 'content';
    const url = new URL(link.href);
    const events = [];
    const add = (type, destination) => events.push({ type, source, destination, placement });

    if (url.origin === origin && pageIds.includes(url.pathname) && url.pathname !== source) {
      add('internal_navigation', url.pathname);
      if (url.pathname === '/support/') add('support_click', url.pathname);
      const product = productIds.find(id => url.pathname === `/apps/${id}/`);
      if (product && (source === '/' || source === '/apps/')) add('product_click', product);
    } else if (url.href === donationUrl) {
      add('donation_click', 'buy-me-a-coffee');
    } else if (link.hasAttribute('data-installer') && url.protocol === 'https:') {
      add('download_click', link.closest('[data-platform]')?.dataset.platform);
    }

    sendEvents(events);
  };
  document.addEventListener('click', track);
  document.addEventListener('auxclick', track);
}

export function trackHeroProduct(product) {
  if (document.documentElement.dataset.analyticsOrigin !== location.origin || location.protocol !== 'https:') return;
  const common = { source: '/', placement: 'hero' };
  sendEvents([
    { ...common, type: 'product_click', destination: product },
    { ...common, type: 'internal_navigation', destination: `/apps/${product}/` },
  ]);
}
