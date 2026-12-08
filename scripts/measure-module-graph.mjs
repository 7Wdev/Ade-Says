import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, relative, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const [rawBuildDirectory, ...rawEntryPaths] = process.argv.slice(2);

if (!rawBuildDirectory || rawEntryPaths.length === 0) {
  throw new Error(
    'Usage: node scripts/measure-module-graph.mjs <build-directory> <entry> [entry ...]',
  );
}

const buildDirectory = resolve(rawBuildDirectory);
const staticImportPattern = /(?:\bimport\s*(?!\()(?:(?:[^"']*?\bfrom\s*)?)|\bexport\s+[^"']*?\bfrom\s*)["']([^"']+)["']/g;
const moduleSizes = new Map();

function measureModule(modulePath) {
  const absolutePath = resolve(modulePath);
  const relativePath = relative(buildDirectory, absolutePath);

  if (relativePath.startsWith('..') || !existsSync(absolutePath)) {
    throw new Error(`Static module is missing or outside the build directory: ${modulePath}`);
  }

  if (moduleSizes.has(absolutePath)) {
    return;
  }

  const source = readFileSync(absolutePath);
  moduleSizes.set(absolutePath, gzipSync(source, { level: 9 }).byteLength);

  for (const match of source.toString('utf8').matchAll(staticImportPattern)) {
    if (match[1].startsWith('.')) {
      measureModule(resolve(dirname(absolutePath), match[1]));
    }
  }
}

rawEntryPaths.forEach((entryPath) => measureModule(resolve(buildDirectory, entryPath)));

let totalGzipBytes = 0;
for (const [modulePath, gzipBytes] of [...moduleSizes].sort((a, b) => b[1] - a[1])) {
  totalGzipBytes += gzipBytes;
  process.stdout.write(`${basename(modulePath).padEnd(56)} ${(gzipBytes / 1024).toFixed(1)} kB\n`);
}

process.stdout.write(
  `\nTotal static module graph: ${(totalGzipBytes / 1024).toFixed(1)} kB gzip `
  + `(${totalGzipBytes} bytes)\n`,
);
