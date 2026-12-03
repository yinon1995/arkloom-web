import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fingerprintAssets } from '../src/fingerprint.mjs';
import worker from '../src/worker.js';

test('changed imports and CSS dependencies invalidate their parents across builds', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'arkloom-cache-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(join(dir, 'js'));
  await writeFile(join(dir, 'js/app.js'), "import './dep.js'");
  await writeFile(join(dir, 'js/dep.js'), "console.log('first')");
  await writeFile(join(dir, 'mark.svg'), '<svg/>');
  await writeFile(join(dir, 'stable.txt'), 'stable');
  await writeFile(join(dir, 'site.css'), 'a{background:url(mark.svg)}');
  const first = await fingerprintAssets(dir);
  await rm(join(dir, 'v'), { recursive: true });
  await writeFile(join(dir, 'js/dep.js'), "console.log('second')");
  await writeFile(join(dir, 'mark.svg'), '<svg> </svg>');
  const second = await fingerprintAssets(dir);
  for (const file of ['js/app.js', 'js/dep.js', 'site.css', 'mark.svg']) assert.notEqual(first(file), second(file), file);
  assert.equal(first('stable.txt'), second('stable.txt'));
});

test('successful fingerprinted assets are immutable, while HTML, legacy URLs and misses revalidate', async () => {
  const origin = 'https://arkloom-web.arkloom.workers.dev';
  for (const [path, status, expected] of [
    ['/apps/', 200, 'no-cache'], ['/assets/site.css', 200, 'no-cache'],
    ['/assets/v/missing-AAAA2222.css', 404, 'no-cache'], ['/deployment.json', 200, 'no-store'],
    ['/assets/v/js/app-AAAA2222.js', 304, 'public, max-age=31536000, immutable'],
  ]) {
    const provider = new Response(null, { status, headers: { ETag: '"test"' } });
    const res = await worker.fetch(new Request(origin + path), { PRODUCTION_ORIGIN: origin, ASSETS: { fetch: () => provider } });
    assert.equal(res.headers.get('Cache-Control'), expected);
    assert.equal(res.status, status);
    assert.equal(res.headers.get('ETag'), '"test"');
  }
});
