export const productIds = ['ktiva', 'tevuna', 'asufa', 'meida', 'amira', 'tamlil'];
export const pageIds = ['/', '/apps/', '/about/', '/support/', '/privacy/', ...productIds.map(id => `/apps/${id}/`)];
export const placements = ['header', 'footer', 'hero', 'collection', 'lineup', 'related', 'studio', 'download', 'content'];
export const donationUrl = 'https://buymeacoffee.com/yinoncoscas';
export const eventsPath = '/api/events';

export function isEvent(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const { type, source, destination, placement } = value;
  if (!pageIds.includes(source) || !placements.includes(placement)) return false;
  if (Object.keys(value).length !== 4) return false;
  switch (type) {
    case 'internal_navigation': return pageIds.includes(destination) && destination !== source;
    case 'product_click': return (source === '/' || source === '/apps/') && productIds.includes(destination);
    case 'support_click': return destination === '/support/' && source !== destination;
    case 'donation_click': return destination === 'buy-me-a-coffee' && source === '/support/';
    case 'download_click': return productIds.some(id => source === `/apps/${id}/`)
      && placement === 'download' && ['windows', 'macos'].includes(destination);
    default: return false;
  }
}
