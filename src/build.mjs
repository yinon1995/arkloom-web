import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { products, validateReleases } from './catalogue.mjs';
import { homePage, appsPage, productPage, aboutPage, supportPage, privacyPage, notFoundPage } from './templates.mjs';
import { preparePage, productionConfig, productionHeaders } from './production.mjs';
import { fingerprintAssets } from './fingerprint.mjs';

const output = fileURLToPath(new URL('../dist/', import.meta.url));
const assets = fileURLToPath(new URL('../public/assets/', import.meta.url));
const production = productionConfig();
validateReleases(products);

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
// Keep local artifacts, source maps and symlinks out of the published assets.
const allowedAssets = /\.(?:css|js|svg|webp|jpg|png|pdf|woff2|txt)$/;
async function copyAssets(from, to) {
  await mkdir(to, { recursive: true });
  for (const entry of await readdir(from, { withFileTypes: true })) {
    if (!/^[a-z0-9][a-z0-9._-]*$/i.test(entry.name)) throw new Error(`Unexpected asset: ${entry.name}`);
    const source = join(from, entry.name);
    const target = join(to, entry.name);
    if (entry.isDirectory()) await copyAssets(source, target);
    else if (entry.isFile() && allowedAssets.test(entry.name)) await cp(source, target);
    else throw new Error(`Unexpected asset: ${entry.name}`);
  }
}
await copyAssets(assets, join(output, 'assets'));

// Vendor Lenis (MIT) from node_modules so the site stays a plain static bundle.
const lenisDir = fileURLToPath(new URL('../node_modules/lenis/', import.meta.url));
const lenis = (await readFile(join(lenisDir, 'dist/lenis.mjs'), 'utf8')).replace(/\/\/# sourceMappingURL=.*$/m, '');
await mkdir(join(output, 'assets/vendor'), { recursive: true });
await writeFile(join(output, 'assets/vendor/lenis.mjs'), lenis);
await cp(join(lenisDir, 'LICENSE'), join(output, 'assets/vendor/lenis-LICENSE.txt'));

const assetName = await fingerprintAssets(join(output, 'assets'));
const pages = [
  ['', homePage(assetName)],
  ['apps', appsPage(assetName)],
  ['about', aboutPage(assetName)],
  ['support', supportPage(assetName)],
  ['privacy', privacyPage(assetName)],
  ...products.map((product) => ['apps/' + product.slug, productPage(product, assetName)]),
];

for (const [route, html] of pages) {
  const directory = join(output, route);
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, 'index.html'), preparePage(html, route, production, assetName));
}

await writeFile(join(output, '404.html'), preparePage(notFoundPage(assetName), null, production, assetName));
await writeFile(join(output, 'robots.txt'), production
  ? `User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${production.origin}/sitemap.xml\n`
  : 'User-agent: *\nDisallow: /\n');
if (production) {
  const urls = pages.map(([route]) => `  <url><loc>${production.origin}${route ? `/${route}/` : '/'}</loc></url>`);
  await writeFile(join(output, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
  await writeFile(join(output, '_headers'), productionHeaders());
  await writeFile(join(output, 'deployment.json'), JSON.stringify({ commit: production.commit }) + '\n');
}

console.log(`Built ${pages.length} pages and a 404 page in dist/.`);
