// The staged allowlisted assets also remain addressable by old bookmarks and open tabs.
import { build } from 'esbuild';
import { readdir } from 'node:fs/promises';
import { extname, join, relative, resolve, sep } from 'node:path';

export async function fingerprintAssets(directory) {
  const files = await readdir(directory, { recursive: true, withFileTypes: true });
  const inputs = files.filter(file => file.isFile()).map(file => join(file.parentPath, file.name));
  const loader = {};
  for (const input of inputs) {
    const extension = extname(input);
    if (!['.js', '.mjs', '.css'].includes(extension)) loader[extension] = 'copy';
  }
  const outdir = join(directory, 'v');
  const { metafile } = await build({
    absWorkingDir: directory, entryPoints: inputs, outbase: directory, outdir, loader, bundle: true, format: 'esm',
    metafile: true, entryNames: '[dir]/[name]-[hash]',
    assetNames: '[dir]/[name]-[hash]',
  });
  const manifest = new Map();
  for (const [output, meta] of Object.entries(metafile.outputs)) {
    if (meta.entryPoint) {
      manifest.set(relative(directory, resolve(directory, meta.entryPoint)).split(sep).join('/'), 'v/' + relative(outdir, resolve(directory, output)).split(sep).join('/'));
    }
  }
  return file => {
    const version = manifest.get(file);
    if (!version) throw new Error('Missing versioned asset: ' + file);
    return version;
  };
}
