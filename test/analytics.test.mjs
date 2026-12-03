import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from '../src/worker.js';
import { pageIds, productIds } from '../public/assets/js/analytics-schema.js';
import { products } from '../src/catalogue.mjs';

const origin = 'https://arkloom-web.example.workers.dev';
const event = { type: 'product_click', source: '/', destination: 'amira', placement: 'hero' };

function request(body = JSON.stringify([event]), options = {}) {
  const {
    url = origin + '/api/events', method = 'POST',
    headers = { Origin: origin, 'Content-Type': 'application/json' },
  } = options;
  return new Request(url, { method, headers, body: method === 'POST' ? body : undefined, duplex: 'half' });
}

function bindings({ limit = true } = {}) {
  const rows = [];
  return {
    rows,
    env: {
      PRODUCTION_ORIGIN: origin,
      CLIENT_EVENT_LIMIT: { limit: async () => ({ success: true }) },
      EVENT_LIMIT: { limit: async ({ key }) => {
        assert.equal(key, 'arkloom-events');
        return { success: limit };
      } },
      ARKLOOM_EVENTS: { writeDataPoint: row => rows.push(row) },
    },
  };
}

test('analytics identifiers mirror the six-product catalogue and only known pages are eligible', () => {
  assert.deepEqual(productIds, products.map(({ slug }) => slug));
  assert.equal(pageIds.length, 11);
});

test('analytics persists only aggregate fields with a server-generated timestamp', async () => {
  const { rows, env } = bindings();
  const events = [event, { ...event, type: 'internal_navigation', destination: '/apps/amira/' }];
  const result = await worker.fetch(request(JSON.stringify(events)), env);
  assert.equal(result.status, 204);
  assert.equal(result.headers.get('Cache-Control'), 'no-store');
  assert.deepEqual(rows, [
    { indexes: ['product_click'], blobs: ['product_click', '/', 'amira', 'hero'] },
    { indexes: ['internal_navigation'], blobs: ['internal_navigation', '/', '/apps/amira/', 'hero'] },
  ]);
});

test('analytics fails closed on cross-origin, malformed, private, oversized or throttled submissions', async () => {
  const { rows, env } = bindings();
  const cases = [
    [request(undefined, { method: 'GET' }), 405],
    [request(undefined, { url: origin + '/api/events?unused=1' }), 404],
    [request(undefined, { url: 'https://preview.invalid/api/events' }), 404],
    [request(undefined, { headers: { Origin: 'https://elsewhere.invalid' } }), 403],
    [request(undefined, { headers: { Origin: origin, 'Sec-Fetch-Site': 'cross-site' } }), 403],
    [request(undefined, { headers: { Origin: origin, 'Content-Type': 'text/plain' } }), 415],
    [request('['), 400],
    [request(JSON.stringify([event, { ...event, email: 'redacted' }])), 400],
    [request(JSON.stringify([{ ...event, source: '/?query' }])), 400],
    [request(JSON.stringify([{ ...event, destination: 'https://external.invalid/' }])), 400],
    [request(JSON.stringify([event, event, event])), 400],
    [request(' '.repeat(769)), 413],
  ];
  for (const [input, status] of cases) {
    const result = await worker.fetch(input, env);
    assert.equal(result.status, status);
    assert.equal(result.headers.has('Location'), false);
  }
  assert.equal((await worker.fetch(request(), { PRODUCTION_ORIGIN: origin })).status, 503);
  assert.equal((await worker.fetch(request(), bindings({ limit: false }).env)).status, 429);
  assert.equal(rows.length, 0);
});

test('private paths and privileged operations have no public Worker route', async () => {
  const { env, rows } = bindings();
  for (const path of ['/admin', '/api/export', '/api/events/read', '/deployment/secrets']) {
    const result = await worker.fetch(request(undefined, { url: origin + path }), env);
    assert.equal(result.status, 404);
    assert.equal(await result.text(), '');
  }
  assert.equal(rows.length, 0);
});

test('binding errors expose neither their messages nor event payloads', async () => {
  const { env } = bindings();
  const fail = () => { throw new Error('synthetic private detail'); };
  for (const override of [{ EVENT_LIMIT: { limit: fail } }, { ARKLOOM_EVENTS: { writeDataPoint: fail } }]) {
    const result = await worker.fetch(request(), { ...env, ...override });
    assert.equal(result.status, 503);
    assert.equal(await result.text(), '');
  }
});


test('a throttled client cannot consume the shared quota or write analytics', async () => {
  const { env, rows } = bindings();
  const input = request();
  input.headers.set('CF-Connecting-IP', '192.0.2.1');
  input.headers.set('X-Forwarded-For', '192.0.2.2');
  env.CLIENT_EVENT_LIMIT.limit = async ({ key }) => {
    assert.equal(key, '192.0.2.1');
    return { success: false };
  };
  env.EVENT_LIMIT.limit = () => assert.fail('shared quota consumed');
  assert.equal((await worker.fetch(input, env)).status, 429);
  assert.equal(rows.length, 0);
});

test('security diagnostics are bounded and omit request and exception details', async () => {
  // A fresh module models a new isolate and gives this test independent suppression state.
  const isolated = (await import('../src/worker.js?security-log-test')).default;
  const { env } = bindings();
  const logs = [];
  const original = console.warn;
  console.warn = record => logs.push(record);
  try {
    for (let i = 0; i < 2; i++) {
      const result = await isolated.fetch(request(undefined, { headers: { Origin: 'https://private.invalid' } }), env);
      assert.equal(result.status, 403);
    }
  } finally {
    console.warn = original;
  }
  assert.deepEqual(logs, [{ event: 'analytics_request_rejected', status: 403 }]);
});

test('upgrade plaintext on the canonical host and serve HTTPS via the static binding', async () => {
  let served = 0;
  const env = { ...bindings().env, ASSETS: { fetch() { served++; return new Response('asset'); } } };
  const path = '//example.invalid/about/?x=1';
  const upgraded = await worker.fetch(new Request(origin.replace('https:', 'http:') + path), env);
  assert.equal(upgraded.status, 308);
  assert.equal(upgraded.headers.get('Location'), origin + path);
  assert.equal((await worker.fetch(new Request('http://other.invalid/'), env)).status, 404);
  assert.equal(served, 0);
  assert.equal(await (await worker.fetch(new Request(origin + '/about/'), env)).text(), 'asset');
  assert.equal(served, 1);
});
