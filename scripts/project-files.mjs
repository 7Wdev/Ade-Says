import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');

/** Lets every script run from any folder. */
export const fromRoot = (...parts) => resolve(ROOT, ...parts);
export const toPosixPath = (path) => path.split(sep).join('/');

export function writeGeneratedFile(path, content) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
  console.log(`Wrote ${toPosixPath(relative(ROOT, path))}`);
}
