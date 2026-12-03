import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdir, readFile, stat } from 'node:fs/promises';
import { test } from 'node:test';
import { platformNames, products, stages, validateReleases } from '../src/catalogue.mjs';
import { productPage } from '../src/templates.mjs';
import { productionConfig } from '../src/production.mjs';

const output = new URL('../dist/', import.meta.url);
const routes = ['', 'apps/', 'about/', 'support/', 'privacy/', ...products.map(({ slug }) => `apps/${slug}/`)];
const production = productionConfig();
const releaseUrls = new Set(products.flatMap(({ platforms }) =>
  Object.values(platforms).flatMap(({ files = [] }) => files.flatMap(({ url, notes }) => (notes ? [url, notes] : [url])))));
const approvedContributionUrl = 'https://buymeacoffee.com/yinoncoscas';
const approvedContactEndpoint = 'https://formspree.io/f/xbgyrgka';

const pageFile = (url) => (url.pathname.endsWith('/') ? new URL('index.html', url) : url);
const read = (route) => readFile(pageFile(new URL(route, output)), 'utf8');

test('all eleven routes are Hebrew RTL pages with one h1 and a skip link', async () => {
  assert.equal(routes.length, 11);
  for (const route of routes) {
    const html = await read(route);
    assert.match(html, /<html lang="he" dir="rtl"(?: | >|>)/, route);
    assert.equal((html.match(/<h1\b/g) ?? []).length, 1, route);
    assert.match(html, /<a class="skip" href="#main">/, route);
    const sections = [...html.matchAll(/<section[^>]*\bid="([^"]+)"[^>]*\bdata-rail="([^"]+)"/g)];
    assert.ok(sections.length >= (route === 'privacy/' ? 1 : 3), `${route}: rail sections`);
    const ids = sections.map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length, `${route}: unique section ids`);
  }
});

test('the collection and hero link to all six products with the corresponding names and icon files', async () => {
  for (const route of ['', 'apps/']) {
    const html = await read(route);
    const shelf = html.match(/<ul class="shelf"[\s\S]*?<\/ul>/)?.[0];
    assert.ok(shelf);
    for (const p of products) {
      const prefix = route ? '../' : '';
      assert.ok(shelf.includes(`href="${prefix}apps/${p.slug}/"`), p.slug);
      assert.ok(shelf.includes(`class="shelf__name">${p.name}<`), p.slug);
    }
    if (route === '') {
      const hero = JSON.parse(html.match(/id="hero-data">([^<]+)<\/script>/)[1]);
      assert.deepEqual(hero.map(({ slug, name, src }) => [slug, name, src.replace(/^assets\/v\/(.+)-[A-Z0-9]{8}\.webp$/, 'assets/$1.webp')]),
        products.map(({ slug, name, iconVariant }) => [slug, name, `assets/products/${slug}-icon-${iconVariant ? iconVariant + '-' : ''}256.webp`]));
    }
  }
});

test('local links, assets and anchors resolve, and external links and form actions are approved', async () => {
  for (const route of routes) {
    const directory = new URL(route, output);
    const html = await read(route);
    const targets = [
      ...[...html.matchAll(/\b(href|src|action)="([^"]+)"/g)].map(([, attribute, target]) => [attribute, target]),
      ...[...html.matchAll(/\bsrcset="([^"]+)"/g)].flatMap(([, sources]) =>
        sources.split(',').map((entry) => ['srcset', entry.trim().split(' ')[0]])),
    ];
    for (const [attribute, target] of targets) {
      const path = target.replaceAll('&amp;', '&');
      const resolved = /^\/(?!\/)/.test(path) ? new URL('.' + path, output) : new URL(path, directory);
      const message = `${route}: ${target}`;
      if (resolved.protocol === 'https:') {
        const isContribution = attribute === 'href' && route === 'support/' && resolved.href === approvedContributionUrl;
        const isContact = attribute === 'action' && route === 'about/' && resolved.href === approvedContactEndpoint;
        const isCanonical = production && attribute === 'href' && resolved.href === production.origin + '/' + route;
        assert.ok((attribute === 'href' && releaseUrls.has(resolved.href)) || isContribution || isContact || isCanonical, message);
        continue;
      }
      assert.ok(resolved.href.startsWith(output.href), message);
      const file = pageFile(resolved);
      if (resolved.hash) {
        const contents = await readFile(file, 'utf8');
        assert.ok(contents.includes(`id="${resolved.hash.slice(1)}"`), message);
      } else {
        assert.ok((await stat(file)).isFile(), message);
      }
    }
  }
});

test('header and footer reach the collection, every product, About and Support', async () => {
  for (const route of routes) {
    const directory = new URL(route, output);
    const html = await read(route);
    const header = html.match(/<header[\s\S]*?<\/header>/)[0];
    const footer = html.match(/<footer[\s\S]*?<\/footer>/)[0];
    for (const markup of [header, footer]) {
      const hrefs = [...markup.matchAll(/href="([^"]+)"/g)].map((m) => new URL(m[1], directory).href);
      for (const dest of ['apps/', 'about/', 'support/', ...products.map((p) => `apps/${p.slug}/`)]) {
        assert.ok(hrefs.includes(new URL(dest, output).href), `${route}: ${dest}`);
      }
    }
  }
});

test('product pages show the true stage and never render an installer without published files', async () => {
  for (const product of products) {
    const html = await read(`apps/${product.slug}/`);
    assert.ok(html.includes(stages[product.stage].label), product.slug);
    assert.match(html, /<section[^>]*id="download"/);
    for (const [platform, name] of Object.entries(platformNames)) {
      const { state, files = [] } = product.platforms[platform];
      assert.ok(['available', 'preview', 'testing', 'planned', 'unavailable'].includes(state));
      if (files.length) assert.ok(['available', 'preview'].includes(state), `${product.slug} ${platform}: files need a released state`);
      const card = html.match(new RegExp(`<article class="platform" data-platform="${platform}" data-state="${state}"[\\s\\S]*?</article>`))?.[0];
      assert.ok(card?.includes(name), `${product.slug} ${platform}`);
      assert.equal(card.includes('installer-link'), files.length > 0);
      if (!files.length) assert.match(card, /עדיין אין גרסה להורדה/);
    }
  }
});

test('product media distinguishes development screenshots, concept sketches and approved icon artwork', async () => {
  for (const product of products) {
    const html = await read(`apps/${product.slug}/`);
    if (product.mediaKind === 'screenshot') {
      assert.match(html, /צילום מסך · גרסת פיתוח/);
    } else {
      // The product's own sections, excluding the sibling cards in #family.
      const own = html.slice(html.indexOf('id="intro"'), html.indexOf('id="family"'));
      if (product.mediaKind === 'sketch') {
        assert.match(own, /סקיצה רעיונית/);
      } else {
        assert.match(own, /יכולות מתוכננות/);
        assert.doesNotMatch(own, /סקיצה רעיונית|data-story/);
        assert.match(html, /class="nav__link nav__trigger"[^>]* data-current/);
      }
      assert.doesNotMatch(own, /צילום מסך/);
      assert.doesNotMatch(own, /<img[^>]+products\/(?!\w+-icon-)/, `${product.slug}: no product screenshots`);
    }
  }
});

test('MEIDA, AMIRA and TAMLIL are planned and have no announced platform or release files', () => {
  const additions = products.filter(({ index }) => Number(index) >= 4);
  assert.deepEqual(additions.map(({ slug, name, alias }) => [slug, name, alias]), [
    ['meida', 'מידע', 'MEIDA'], ['amira', 'אמירה', 'AMIRA'], ['tamlil', 'תמליל', 'TAMLIL'],
  ]);
  for (const p of additions) {
    assert.equal(p.stage, 'planning');
    assert.equal(p.mediaKind, 'icon');
    for (const platform of Object.values(p.platforms)) {
      assert.equal(platform.state, 'unavailable');
      assert.equal((platform.files || []).length, 0);
    }
  }
});

test('support links only to the approved founder profile and keeps contributions optional', async () => {
  const html = await read('support/');
  const links = [...html.matchAll(/<a\b[^>]*href="(https?:[^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(links, [approvedContributionUrl]);
  assert.ok(html.includes(`href="${approvedContributionUrl}" target="_blank" rel="noopener noreferrer"`));
  assert.match(html, /התוכנות יישארו חינמיות לכולם, עם תרומה או בלעדיה/);
  assert.doesNotMatch(html, /אי אפשר לתרום כרגע|<form\b|<iframe\b/);
});

test('the form is present only on About and public pages keep the receiving address private', async () => {
  for (const route of routes) {
    const html = await read(route);
    assert.equal((html.match(/<form\b/g) ?? []).length, route === 'about/' ? 1 : 0);
    assert.doesNotMatch(html, /mailto:|mail\.google\.com\/mail|(?:@|%40)gmail\.com/i);
  }
});

test('the contact form posts to Formspree with validation, spam protection and the ArkLoom subject', async () => {
  const html = await read('about/');
  const section = html.match(/<section[^>]*id="join"[\s\S]*?<\/section>/)?.[0];
  assert.ok(section);
  assert.ok(section.includes(`action="${approvedContactEndpoint}" method="post"`));
  assert.match(section, /name="subject" value="ArkLoom Web — פנייה מהאתר"/);
  assert.match(section, /name="_language" value="he"/);
  assert.match(section, /<select name="topic" required>/);
  assert.match(section, /<input type="email" name="email"[^>]+required>/);
  assert.match(section, /<textarea name="message"[^>]+required>/);
  assert.match(section, /<button class="btn btn--primary" type="submit">[\s\S]*?<span>שליחת פנייה<\/span><\/button>/);
  assert.match(section, /name="_gotcha" hidden/);
  assert.doesNotMatch(section, /name="_(next|captcha|cc|autoresponse)"/);
  for (const topic of ['הצעות, משוב ורעיונות לפיתוח', 'שיתופי פעולה מקצועיים ופיתוח משותף', 'תמיכה כספית, חסויות ומימון משמעותי', 'הצעות לפרסום או לשילוב מוצר עצמאי']) {
    assert.ok(section.includes(topic), topic);
  }
});

test('an available platform shows the primary installer, integrity details and alternate builds', () => {
  const product = structuredClone(products[0]);
  const url = 'https://github.com/example/application/releases';
  const checksum = '0f'.repeat(32);
  const common = { version: '1.0.0', channel: 'stable', checksum, notes: `${url}/tag/v1.0.0`, sizeBytes: 12_500_000 };
  product.platforms.windows = {
    state: 'available', note: 'בדיקה', details: [],
    files: [
      { ...common, filename: 'example.exe', architecture: 'x64', format: 'EXE', url: `${url}/download/v1.0.0/example.exe`, minimumOS: 'Windows 11', signing: 'Signed' },
      { ...common, filename: 'alternate.zip', architecture: 'arm64', format: 'ZIP', url: `${url}/download/v1.0.0/alternate.zip` },
    ],
  };
  validateReleases([product]);
  const html = productPage(product);
  assert.match(html, /12\.5 MB[\s\S]*Windows 11[\s\S]*Signed[\s\S]*example\.exe" data-installer[\s\S]*SHA-256[\s\S]*<details class="release-options">[\s\S]*alternate\.zip/);
  assert.match(html, /data-platform="macos" data-state="unavailable"/);
  product.platforms.windows.files[0].url = 'https://github.com.evil.invalid/owner/repo/releases/download/v1/a';
  assert.throws(() => validateReleases([product]), /release metadata or destination/);
});

test('404 assets resolve from nested URLs and only production publishes analytics and indexing metadata', async () => {
  const errorPage = await read('404.html');
  assert.match(errorPage, /name="robots" content="noindex"/);
  assert.match(errorPage, /href="\/assets\/v\/site-[A-Z0-9]{8}\.css"/);
  assert.doesNotMatch(errorPage, /data-rum-token|rel="canonical"/);
  const robots = await read('robots.txt');
  if (!production) assert.match(robots, /Disallow: \//);
  for (const route of routes) {
    const html = await read(route);
    if (production) {
      assert.ok(html.includes(`rel="canonical" href="${production.origin}/${route}"`));
      assert.equal((html.match(/data-rum-token/g) ?? []).length, 1);
      assert.equal((html.match(/src="\/assets\/v\/js\/beacon-[A-Z0-9]{8}\.js"/g) ?? []).length, 1);
      assert.ok(html.includes(`data-rum-token="${production.token}"`));
      assert.equal((await read('sitemap.xml')).includes(`<loc>${production.origin}/${route}</loc>`), true);
    } else {
      assert.doesNotMatch(html, /data-analytics-origin|data-rum-token|rel="canonical"/);
    }
  }
  if (production) {
    assert.deepEqual(JSON.parse(await read('deployment.json')), { commit: production.commit });
    const headers = await read('_headers');
    assert.match(headers, /script-src 'self' 'sha256-[^']+' https:\/\/static\.cloudflareinsights\.com/);
    assert.match(headers, /form-action https:\/\/formspree\.io/);
    assert.match(headers, /frame-ancestors 'none'/);
    assert.ok((await stat(new URL('assets/brand/arkloom-social.png', output))).isFile());
  }
});

test('client scripts parse and vendored Lenis ships with its licence', async () => {
  const js = new URL('assets/js/', output);
  for (const file of await readdir(js)) execFileSync(process.execPath, ['--check', new URL(file, js).pathname]);
  assert.ok((await stat(new URL('assets/vendor/lenis.mjs', output))).size > 1000);
  assert.match(await readFile(new URL('assets/vendor/lenis-LICENSE.txt', output), 'utf8'), /MIT/);
});


test('the approved ArkLoom monogram is used in the shared header, footer and favicon', async () => {
  const mark = await readFile(new URL('assets/brand/arkloom-mark.svg', output), 'utf8');
  const favicon = await readFile(new URL('assets/favicon.svg', output), 'utf8');
  const geometry = mark.match(/<path[^>]*\bd="([^"]+)"/)?.[1];
  assert.ok(geometry && geometry.length > 300);
  assert.ok(favicon.includes(geometry));
  const css = await readFile(new URL('assets/site.css', output), 'utf8');
  assert.match(css, /mask:\s*url\("brand\/arkloom-mark\.svg"\)/);
  for (const route of routes) {
    const html = await read(route);
    assert.match(html, /<header[\s\S]*?class="brand-mark"[^>]*aria-hidden="true"[\s\S]*?<\/header>/);
    assert.match(html, /<footer[\s\S]*?class="brand-mark"[^>]*aria-hidden="true"[\s\S]*?<\/footer>/);
    assert.match(html, /<link rel="icon" href="[^"]*assets\/v\/favicon-[A-Z0-9]{8}\.svg"/);
  }
});
