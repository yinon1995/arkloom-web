import assert from 'node:assert/strict';
import { products } from './catalogue.mjs';

const { ARKLOOM_ORIGIN: origin, ARKLOOM_COMMIT: commit } = process.env;
assert.match(origin ?? '', /^https:\/\/arkloom-web\.[a-z0-9-]+\.workers\.dev$/);
assert.match(commit ?? '', /^[a-f\d]{40}$/);
const request = (path, options) => fetch(new URL(path, origin), {
  redirect: 'manual', signal: AbortSignal.timeout(15_000), ...options,
});

// A new workers.dev route can propagate after the control plane confirms deployment.
let visible = false;
for (let attempt = 0; attempt < 12; attempt++) {
  const res = await request('/deployment.json');
  if (res.status === 200 && (await res.json()).commit === commit) {
    visible = true;
    break;
  }
  if (attempt < 11) await new Promise(resolve => setTimeout(resolve, 2500));
}
assert.ok(visible, 'Expected revision did not become visible on the public route');

// Start with a credential-free HTTP GET so HSTS in a browser cannot mask an edge misconfiguration.
const insecure = new URL('/about/', origin);
insecure.protocol = 'http:';
const upgrade = await request(insecure);
assert.ok([301, 302, 307, 308].includes(upgrade.status), 'HTTP must redirect to HTTPS (received ' + upgrade.status + ')');
assert.equal(new URL(upgrade.headers.get('Location'), insecure).href, origin + '/about/');

const routes = ['/', '/apps/', '/about/', '/support/', '/privacy/', ...products.map(({ slug }) => `/apps/${slug}/`)];
for (const route of routes) {
  const response = await request(route);
  assert.equal(response.status, 200, route);
  assert.match(response.headers.get('Content-Type') ?? '', /^text\/html\b/i, route);
  assert.match(response.headers.get('Content-Security-Policy') ?? '', /frame-ancestors 'none'/, route);
  assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff', route);
  assert.equal(response.headers.get('X-Frame-Options'), 'DENY', route);
  const hsts = response.headers.get('Strict-Transport-Security') ?? '';
  const duration = hsts.match(/(?:^|;)\s*max-age=(\d+)\s*(?:;|$)/i);
  assert.ok(duration && Number(duration[1]) >= 31536000, 'Expected one-year HSTS on ' + route);
  assert.equal(response.headers.get('Cache-Control'), 'no-cache', route);
  const html = await response.text();
  if (route === '/') {
    for (const pattern of [/rel="stylesheet" href="([^"]+)"/, /type="module" src="([^"]+)"/]) {
      const path = html.match(pattern)?.[1];
      assert.match(path ?? '', /^assets\/v\/.+-[A-Z0-9]{8}\.(css|js)$/);
      const asset = await request('/' + path);
      assert.equal(asset.status, 200, path);
      assert.equal(asset.headers.get('Cache-Control'), 'public, max-age=31536000, immutable', path);
    }
  }
  assert.ok(html.includes(`rel="canonical" href="${origin}${route}"`), route);
  assert.equal((html.match(/data-rum-token/g) ?? []).length, 1, route);
  assert.doesNotMatch(html, /mailto:|@gmail\.com/i, route);
  if (route === '/support/') assert.match(html, /target="_blank" rel="noopener noreferrer"/);
  const product = products.find(({ slug }) => route === `/apps/${slug}/`);
  if (product && !Object.values(product.platforms).some(({ files }) => files?.length)) {
    assert.doesNotMatch(html, /\bdata-installer\b/, route);
  }
}
for (const route of ['/.git/config', '/.env', '/src/catalogue.mjs', '/docs/ANALYTICS.md', '/unknown/nested/path']) {
  assert.equal((await request(route)).status, 404, route);
}
const release = await request('/deployment.json');
assert.equal(release.status, 200);
assert.equal(release.headers.get('Cache-Control'), 'no-store');
assert.deepEqual(await release.json(), { commit });
const redirect = await request('/about');
assert.ok([301, 307, 308].includes(redirect.status));
assert.equal(new URL(redirect.headers.get('Location'), origin).href, origin + '/about/');
const events = await request('/api/events', { method: 'POST', headers: { Origin: 'https://different.invalid' } });
assert.equal(events.status, 403);
console.log(`Anonymous HTTPS, commit, routing and security headers verified for ${routes.length} pages at ${origin}.`);
