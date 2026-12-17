import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** Use sample counts for offsets. MP3 padding and rounded player durations drift across chapters. */
export function chaptersFor(directory, language) {
  const files = readdirSync(directory).filter(name => new RegExp('^' + language + '-[1-9][0-9]*\\.txt$').test(name));
  if (!files.length) throw Error('Missing approved scripts for ' + language);
  let offset = 0;
  return files.map((_, i) => {
    const id = language + (i + 1);
    const base = resolve(directory, language + '-' + (i + 1));
    const text = readFileSync(base + '.txt', 'utf8').trim();
    const audio = base + '.wav';
    const { streams } = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', audio]));
    const stream = streams[0];
    if (!text || streams.length !== 1 || stream.codec_name !== 'pcm_s16le' || stream.channels !== 1 ||
        stream.time_base !== '1/24000' || !(stream.duration_ts > 0)) throw Error('Invalid script or WAV for ' + id);
    const chapter = { id, text, audio, language, offset, samples: stream.duration_ts };
    offset += chapter.samples;
    return chapter;
  });
}

/** ASR independently checks the recording. Forced alignment then uses the approved words. */
export function runModel(chapters, directory, task) {
  const cwd = resolve(directory, task);
  mkdirSync(cwd, { recursive: true });
  const requests = chapters.map(({ id, text, audio, language }) => ({
    id, language, audio, text: task === 'align' ? text : undefined, options: { return_timestamps: true },
  }));
  writeFileSync(resolve(cwd, 'requests.json'), JSON.stringify(requests));
  execFileSync(resolve('.cache/align/runtime/audiocpp_cli.exe'), [
    '--task', task, '--family', 'cohere_asr2', '--backend', 'cuda',
    '--model', resolve('.cache/align/align.gguf'), '--request-sequence', 'requests.json',
    '--words-out', 'words.json', '--out-dir', 'output', '--batch-manifest-out', 'batch.json',
  ], { cwd, stdio: ['ignore', 'ignore', 'inherit'] });
  return chapters.flatMap(({ id, offset, samples }) => {
    const words = JSON.parse(readFileSync(resolve(cwd, 'words_' + id + '.json'), 'utf8'));
    if (!words.length) throw Error('No words for ' + id);
    console.log(id, words.map(w => w.word).join(' '));
    return words.map(({ word, start_sample: start, end_sample: end }) => {
      if (!(start >= 0 && end > start && end <= samples)) throw Error('Invalid timing for ' + word);
      return { word, start: Math.round((start + offset) / 24), end: Math.round((end + offset) / 24) };
    });
  });
}

export function encode(chapters, output) {
  const inputs = chapters.flatMap(({ audio }) => ['-i', audio]);
  const sources = chapters.map((_, i) => '[' + i + ':a]').join('');
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex',
    sources + 'concat=n=' + chapters.length + ':v=0:a=1[out]', '-map', '[out]',
    '-c:a', 'libmp3lame', '-b:a', '160k', output]);
}
