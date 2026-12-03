// Protected production runner only. Public output contains deployment IDs and outcomes.
import assert from 'node:assert/strict';
import { readFile, writeFile, appendFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const script = '/workers/scripts/arkloom-web';
const id = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

export function accountApi(account, token, send = fetch) {
  assert.ok(/^[a-f\d]{32}$/i.test(account ?? '') && token, 'Missing Cloudflare environment configuration');
  return async (path, body, allowMissing = false) => {
    const response = await send('https://api.cloudflare.com/client/v4/accounts/' + account + path, {
      method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(20000),
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      ...(body && { body: JSON.stringify(body) }),
    });
    const data = await response.json();
    if (allowMissing && response.status === 404 && data.errors?.some(e => [10007, 10090].includes(e.code))) return null;
    if (!response.ok || data.success !== true) throw new Error('Cloudflare request failed for ' + path + ' (HTTP ' + response.status + ')');
    return data.result;
  };
}

function deploymentId(value) {
  assert.ok(typeof value === 'string' && value.length === 36 && id.test(value), 'Invalid Cloudflare identifier');
  // Persist only a canonical representation constructed from the UUID's 16 bytes.
  const bytes = Buffer.from(value.replaceAll('-', ''), 'hex');
  assert.equal(bytes.length, 16);
  return [bytes.subarray(0, 4), bytes.subarray(4, 6), bytes.subarray(6, 8),
    bytes.subarray(8, 10), bytes.subarray(10)].map(part => part.toString('hex')).join('-');
}

async function active(api) {
  const result = await api(script + '/deployments', undefined, true);
  if (result === null) return null;
  assert.ok(Array.isArray(result.deployments), 'Invalid Worker deployment list');
  if (result.deployments.length === 0) return null;
  const latest = result.deployments[0];
  assert.ok(latest && id.test(latest.id) && latest.versions?.length === 1 &&
    latest.versions[0].percentage === 100 && id.test(latest.versions[0].version_id),
  'Expected one active version receiving all traffic');
  return { deployment: deploymentId(latest.id), version: deploymentId(latest.versions[0].version_id) };
}

export async function capture(api) {
  const settings = await api('/workers/subdomain');
  assert.equal(settings.subdomain, 'arkloom', 'Wrong Cloudflare account subdomain');
  const previous = await active(api);
  if (previous) {
    const route = await api(script + '/subdomain');
    assert.ok(typeof route.enabled === 'boolean' && route.previews_enabled === false, 'Unexpected existing route settings');
    return { ...previous, enabled: route.enabled === true };
  }
  return null;
}

export async function confirm(api, label) {
  const current = await active(api);
  assert.ok(current, 'No active deployment');
  const version = await api(script + '/versions/' + current.version);
  assert.equal(version.annotations?.['workers/message'], label, 'Active version does not belong to this run');
  return current;
}

export async function recover(api, previous, label) {
  const current = await active(api);
  if (current?.deployment === previous?.deployment) return 'Deployment unchanged';
  assert.equal((await confirm(api, label)).deployment, current?.deployment, 'Deployment changed during recovery');
  if (!previous || previous.enabled === false) {
    await api(script + '/subdomain', { enabled: false, previews_enabled: false });
    const route = await api(script + '/subdomain');
    assert.ok(route.enabled === false && route.previews_enabled === false, 'Failed to disable initial public route');
    return 'Disabled first-release public route';
  }
  assert.ok(id.test(previous.version), 'Invalid previous version');
  await api(script + '/deployments', {
    strategy: 'percentage', versions: [{ version_id: previous.version, percentage: 100 }],
    annotations: { 'workers/message': 'Recovery for ' + label },
  });
  assert.equal((await active(api))?.version, previous.version, 'Previous version has not been restored');
  return 'Restored previous version ' + previous.version;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const api = accountApi(process.env.CLOUDFLARE_ACCOUNT_ID, process.env.CLOUDFLARE_API_TOKEN);
  const label = process.env.ARKLOOM_RELEASE_LABEL;
  assert.match(label ?? '', /^ArkLoom [a-f\d]{40} run \d+\.\d+$/);
  const store = join(process.env.RUNNER_TEMP, 'arkloom-before.json');
  const command = process.argv[2];
  let message;
  if (command === 'capture') {
    const prior = await capture(api);
    await writeFile(store, JSON.stringify(prior), { flag: 'wx', mode: 0o600 });
    message = prior ? 'Prior deployment ' + prior.deployment : 'No previous Worker deployment';
  } else if (command === 'confirm') {
    message = 'Confirmed Cloudflare deployment ' + (await confirm(api, label)).deployment;
  } else {
    assert.equal(command, 'recover');
    message = await recover(api, JSON.parse(await readFile(store, 'utf8')), label);
  }
  console.log(message);
  await appendFile(process.env.GITHUB_STEP_SUMMARY, 'Cloudflare ' + command + ' completed for ' + label + '\n');
}
