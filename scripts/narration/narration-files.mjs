import { existsSync, readFileSync } from 'node:fs';
import { fromRoot } from '../project-files.mjs';

export function assertSlug(slug = '') {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) throw new Error('Name the folder of a post, such as 02-steganography.');
  return slug;
}

/** Spoken forms of formulas, code and symbols. Optional for a post. */
export function readDictionary(slug, language) {
  const path = fromRoot('narration', slug, `${language}.json`);
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
}
