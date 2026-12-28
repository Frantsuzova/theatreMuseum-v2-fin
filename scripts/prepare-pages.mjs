import {
  copyFileSync,
  cpSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const publicFiles = [
  'admin/app.js',
  'admin/config.js',
  'admin/index.html',
  'admin/style.css',
  'app.watercolor.js',
  'direction-photo-manifest.json',
  'manifest.webmanifest',
  'map.yandex.js',
  'routes.api.js',
  'routes.css',
  'styles.css',
  'sw.js',
  'walk.demo.js',
  'walk.progress.js',
];

const htmlEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function resolveOutputPath(path) {
  if (lstatSync(path, { throwIfNoEntry: false })) {
    return realpathSync.native(path);
  }
  return join(resolveOutputPath(dirname(path)), basename(path));
}

function preparePages() {
  const [outputPath, ...extraArgs] = process.argv.slice(2);
  if (!outputPath || !isAbsolute(outputPath) || extraArgs.length) {
    throw new Error('Usage: node scripts/prepare-pages.mjs <absolute-output-directory>');
  }

  const apiKey = process.env.YANDEX_MAPS_API_KEY?.trim();
  // Cloud /v1/config is primary. A legacy Pages secret is optional.

  const sourceDir = realpathSync.native(fileURLToPath(new URL('../', import.meta.url)));
  const outputDir = resolveOutputPath(resolve(outputPath));
  const outputFromSource = relative(sourceDir, outputDir);
  if (!isAbsolute(outputFromSource) && outputFromSource.split(sep)[0] !== '..') {
    throw new Error('The output directory must be outside the repository.');
  }
  const existingOutput = lstatSync(outputDir, { throwIfNoEntry: false });
  if (existingOutput && (!existingOutput.isDirectory() || readdirSync(outputDir).length)) {
    throw new Error('The output path must be a new directory or an empty directory.');
  }

  const index = readFileSync(join(sourceDir, 'index.html'), 'utf8');
  const keyTag = /(<meta name="yandex-maps-api-key" content=")("\s*\/?>)/g;
  if ([...index.matchAll(keyTag)].length !== 1) {
    throw new Error('index.html must contain one empty yandex-maps-api-key meta tag.');
  }
  const escapedKey = (apiKey || '').replace(/[&<>"']/g, (character) => htmlEntities[character]);
  const preparedIndex = index.replace(keyTag, (_tag, before, after) => `${before}${escapedKey}${after}`);

  mkdirSync(dirname(outputDir), { recursive: true });
  const stagingDir = mkdtempSync(join(dirname(outputDir), '.museum-pages-'));
  try {
    for (const file of publicFiles) {
      const output = join(stagingDir, file);
      mkdirSync(dirname(output), { recursive: true });
      copyFileSync(join(sourceDir, file), output);
    }
    cpSync(join(sourceDir, 'assets'), join(stagingDir, 'assets'), {
      recursive: true,
      filter: (path) => !basename(path).startsWith('.') && !lstatSync(path).isSymbolicLink(),
    });
    writeFileSync(join(stagingDir, 'index.html'), preparedIndex, 'utf8');
    renameSync(stagingDir, outputDir);
  } catch (error) {
    rmSync(stagingDir, { recursive: true, force: true });
    throw error;
  }
}

try {
  preparePages();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
