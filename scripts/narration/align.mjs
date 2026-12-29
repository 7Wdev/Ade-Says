import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fromRoot } from '../project-files.mjs';

const SAMPLES_PER_MS = 24;

/** Counts samples, because MP3 padding adds up across chapters. */
function countSamples(audio) {
  const args = ['-v', 'error', '-show_streams', '-of', 'json', audio];
  const { streams: [stream, ...others] } = JSON.parse(execFileSync('ffprobe', args));
  const isExpected = others.length === 0
    && stream.codec_name === 'pcm_s16le'
    && stream.channels === 1
    && stream.time_base === '1/24000'
    && stream.duration_ts > 0;
  if (!isExpected) throw new Error(`${audio} must be a mono WAV file with 24 kHz and 16 bits.`);
  return stream.duration_ts;
}

/** Reads the approved texts with their recordings, in order. */
export function readChapters(directory, language) {
  const pattern = new RegExp(`^${language}-[1-9][0-9]*\\.txt$`);
  const count = readdirSync(directory).filter((name) => pattern.test(name)).length;
  if (count === 0) throw new Error(`There are no ${language} texts in ${directory}.`);

  let offset = 0;
  return Array.from({ length: count }, (_, index) => {
    const base = resolve(directory, `${language}-${index + 1}`);
    const text = readFileSync(`${base}.txt`, 'utf8').trim();
    if (!text) throw new Error(`${base}.txt is empty.`);

    const audio = `${base}.wav`;
    const samples = countSamples(audio);
    const chapter = { id: `${language}${index + 1}`, text, audio, language, offset, samples };
    offset += samples;
    return chapter;
  });
}

function readWords(directory, { id, offset, samples }) {
  const words = JSON.parse(readFileSync(resolve(directory, `words_${id}.json`), 'utf8'));
  if (words.length === 0) throw new Error(`The model heard no words in ${id}.`);

  console.log(id, words.map(({ word }) => word).join(' '));
  return words.map(({ word, start_sample: start, end_sample: end }) => {
    if (!(start >= 0 && end > start && end <= samples)) throw new Error(`The timing of "${word}" is invalid.`);
    return {
      word,
      start: Math.round((start + offset) / SAMPLES_PER_MS),
      end: Math.round((end + offset) / SAMPLES_PER_MS),
    };
  });
}

/** Runs the local speech model. `asr` writes down what it hears, `align` times the given text. */
export function runModel(chapters, directory, task) {
  const cwd = resolve(directory, task);
  mkdirSync(cwd, { recursive: true });
  const requests = chapters.map(({ audio, id, language, text }) => ({
    id,
    language,
    audio,
    text: task === 'align' ? text : undefined,
    options: { return_timestamps: true },
  }));
  writeFileSync(resolve(cwd, 'requests.json'), JSON.stringify(requests));

  execFileSync(fromRoot('.cache/align/runtime/audiocpp_cli.exe'), [
    '--task', task,
    '--family', 'cohere_asr2',
    '--backend', 'cuda',
    '--model', fromRoot('.cache/align/align.gguf'),
    '--request-sequence', 'requests.json',
    '--words-out', 'words.json',
    '--out-dir', 'output',
    '--batch-manifest-out', 'batch.json',
  ], { cwd, stdio: ['ignore', 'ignore', 'inherit'] });

  return chapters.flatMap((chapter) => readWords(cwd, chapter));
}

/** Joins the recordings into one MP3 file. */
export function encodeMp3(chapters, output) {
  const sources = chapters.map((_, index) => `[${index}:a]`).join('');
  execFileSync('ffmpeg', [
    '-v', 'error',
    '-y',
    ...chapters.flatMap(({ audio }) => ['-i', audio]),
    '-filter_complex', `${sources}concat=n=${chapters.length}:v=0:a=1[out]`,
    '-map', '[out]',
    '-c:a', 'libmp3lame',
    '-b:a', '160k',
    output,
  ]);
}
