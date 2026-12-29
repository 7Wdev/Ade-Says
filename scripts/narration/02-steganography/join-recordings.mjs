// Joins the original recordings, found by their exact length: node <this file> [folder]
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fromRoot } from '../../project-files.mjs';

const CHAPTER_SECONDS = { ar: [185.31, 271.87, 228.41], en: [176.98, 267.27, 215.98] };

const source = resolve(process.argv[2] ?? join(homedir(), 'Downloads'));
const output = fromRoot('narration/02-steganography');
// `-n` keeps files that exist.
const ffmpeg = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-n', ...args]);

function getDuration(path) {
  const args = ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path];
  return Number(execFileSync('ffprobe', args, { encoding: 'utf8' }));
}

const recordings = readdirSync(source)
  .filter((name) => /^Generated Audio .*\.wav$/i.test(name))
  .map((name) => ({ path: join(source, name), duration: getDuration(join(source, name)) }));

function findRecording(seconds) {
  const matches = recordings.filter(({ duration }) => Math.abs(duration - seconds) < 0.01);
  if (matches.length !== 1) throw new Error(`Expected one recording of ${seconds} seconds, but found ${matches.length}.`);
  return matches[0].path;
}

mkdirSync(output, { recursive: true });
for (const [language, chapters] of Object.entries(CHAPTER_SECONDS)) {
  const paths = chapters.map(findRecording);
  const master = join(output, `${language}.wav`);
  ffmpeg(
    ...paths.flatMap((path) => ['-i', path]),
    '-filter_complex', '[0:a][1:a][2:a]concat=n=3:v=0:a=1[out]',
    '-map', '[out]',
    '-c:a', 'pcm_s16le',
    master,
  );
  ffmpeg('-i', master, '-c:a', 'libmp3lame', '-b:a', '160k', join(output, `${language}.mp3`));
  console.log(language, paths);
}
