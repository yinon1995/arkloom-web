import { createHash } from 'node:crypto';
import { themeBootstrap } from './templates.mjs';

export const beaconScript = 'https://static.cloudflareinsights.com/beacon.min.js';

export function productionConfig(env = process.env) {
  if (env.ARKLOOM_PRODUCTION !== '1') return null;
  const origin = env.ARKLOOM_ORIGIN ?? '';
  const token = env.ARKLOOM_RUM_TOKEN ?? '';
  const commit = env.ARKLOOM_COMMIT ?? '';
  if (!/^https:\/\/arkloom-web\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.workers\.dev$/.test(origin)) {
    throw new Error('Set ARKLOOM_ORIGIN to the canonical ArkLoom Workers HTTPS origin.');
  }
  if (!/^[a-f\d]{32}$/i.test(token)) throw new Error('Set ARKLOOM_RUM_TOKEN to the public Cloudflare beacon token.');
  if (!/^[a-f\d]{40}$/i.test(commit)) throw new Error('Set ARKLOOM_COMMIT to the full Git commit SHA.');
  return { origin, token, commit };
}

export function preparePage(html, route, config) {
  if (!config || route === null) {
    return html.replace('</head>', '<meta name="robots" content="noindex">\n</head>');
  }
  const canonical = config.origin + (route ? `/${route}/` : '/');
  return html.replace('<html lang="he" dir="rtl">', `<html lang="he" dir="rtl" data-analytics-origin="${config.origin}">`)
    .replace('</head>', `<link rel="canonical" href="${canonical}">
<meta property="og:url" content="${canonical}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="ArkLoom">
<meta property="og:image" content="${config.origin}/assets/brand/arkloom-social.png">
<meta name="twitter:card" content="summary_large_image">
<script defer src="${beaconScript}" data-cf-beacon='{"token":"${config.token}"}'></script>
</head>`);
}

export function productionHeaders() {
  const hash = createHash('sha256').update(themeBootstrap).digest('base64');
  const csp = [
    "default-src 'none'",
    `script-src 'self' 'sha256-${hash}' https://static.cloudflareinsights.com`,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self'",
    "connect-src 'self' https://formspree.io https://cloudflareinsights.com",
    'form-action https://formspree.io',
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "object-src 'none'",
  ].join('; ');
  return `/*
  Content-Security-Policy: ${csp}
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
  Strict-Transport-Security: max-age=31536000

/assets/*
  Cache-Control: public, max-age=3600

/deployment.json
  Cache-Control: no-store
`;
}
