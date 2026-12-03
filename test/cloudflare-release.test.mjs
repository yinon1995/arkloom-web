import assert from 'node:assert/strict';
import { test } from 'node:test';
import { accountApi, capture, confirm, recover } from '../src/cloudflare-release.mjs';

const uuid = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const worker = '/workers/scripts/arkloom-web';
const label = 'ArkLoom ' + 'a'.repeat(40) + ' run 23.1';

function isolatedWorker(firstLaunch = false) {
  let version = firstLaunch ? null : 1;
  let deployment = 1;
  let route = { enabled: !firstLaunch, previews_enabled: false };
  const publish = next => { version = next; deployment++; route.enabled = true; };
  const api = async (path, body) => {
    if (path === '/workers/subdomain') return { subdomain: 'arkloom' };
    if (path === worker + '/subdomain') {
      if (body) route = { ...body };
      return { ...route };
    }
    if (path === worker + '/deployments') {
      if (body) {
        assert.deepEqual(body.versions, [{ version_id: uuid(1), percentage: 100 }]);
        assert.equal(body.strategy, 'percentage');
        publish(1);
      }
      return version && { deployments: [{ id: uuid(deployment), versions: [{ version_id: uuid(version), percentage: 100 }] }] };
    }
    assert.equal(path, worker + '/versions/' + uuid(version));
    return { annotations: { 'workers/message': version === 2 ? label : 'separate release' } };
  };
  return { api, publish };
}

test('failed update restores the previously captured version and verifies traffic', async () => {
  const { api, publish } = isolatedWorker();
  const prior = await capture(api);
  publish(2);
  assert.equal((await confirm(api, label)).version, uuid(2));
  assert.match(await recover(api, prior, label), /Restored/);
  assert.equal((await capture(api)).version, prior.version);
});

test('failed first launch disables public and preview URLs; another run is left intact', async () => {
  const { api, publish } = isolatedWorker(true);
  const prior = await capture(api);
  assert.equal(prior, null);
  assert.match(await recover(api, prior, label), /unchanged/);
  publish(2);
  assert.match(await recover(api, prior, label), /Disabled/);
  assert.deepEqual(await api(worker + '/subdomain'), { enabled: false, previews_enabled: false });
  const disabled = await capture(api);
  assert.equal(disabled.enabled, false);
  publish(2);
  await recover(api, disabled, label);
  assert.equal((await capture(api)).enabled, false);
  publish(3);
  await assert.rejects(recover(api, prior, label), /does not belong/);
  assert.equal((await capture(api)).version, uuid(3));
});

test('provider authorization errors cannot be mistaken for an absent Worker', async () => {
  const api = accountApi('a'.repeat(32), 'synthetic', async (url, options) => {
    assert.equal(new URL(url).origin, 'https://api.cloudflare.com');
    assert.equal(options.redirect, 'error');
    return Response.json({success:false,errors:[{code:10000}]},{status:403});
  });
  await assert.rejects(capture(api), /HTTP 403/);
});

test('an allocated Worker can have zero deployments after a rejected first upload', async () => {
  const api = async (path, body) => {
    assert.equal(body, undefined);
    if (path === '/workers/subdomain') return { subdomain: 'arkloom' };
    assert.equal(path, worker + '/deployments');
    return { deployments: [] };
  };
  assert.equal(await capture(api), null);
  assert.match(await recover(api, null, label), /unchanged/);
  await assert.rejects(confirm(api, label), /No active deployment/);
  await assert.rejects(recover(async () => ({}), null, label), /Invalid Worker deployment list/);
});
