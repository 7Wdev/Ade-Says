import { execFileSync } from 'node:child_process';
import { readdirSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

// The six completed AI Studio players have unique durations. Never rely on download order.
const source = resolve(process.argv[2] ?? join(homedir(), 'Downloads'));
const output = resolve('narration/02-steganography');
const expected = { ar: [185.31, 271.87, 228.41], en: [176.98, 267.27, 215.98] };
const files = readdirSync(source).filter(name => /^Generated Audio .*\.wav$/i.test(name)).map(name => {
  const path = join(source, name);
  const duration = Number(execFileSync('ffprobe', ['-v','error','-show_entries','format=duration','-of','csv=p=0',path], {encoding:'utf8'}));
  return { path, duration };
});

mkdirSync(output, {recursive:true});
for (const [language, chapters] of Object.entries(expected)) {
  const inputs = chapters.map(seconds => {
    const candidates = files.filter(file => Math.abs(file.duration - seconds) < 0.01);
    if (candidates.length !== 1) throw new Error('Expected one ' + seconds + ' second WAV, found ' + candidates.length);
    return candidates[0].path;
  });
  // Concatenate uncompressed samples first, then encode only once for browser playback.
  const master = join(output,language + '.wav');
  execFileSync('ffmpeg',['-v','error','-n', ...inputs.flatMap(path => ['-i',path]),
    '-filter_complex','[0:a][1:a][2:a]concat=n=3:v=0:a=1[out]','-map','[out]','-c:a','pcm_s16le',master]);
  execFileSync('ffmpeg',['-v','error','-n','-i',master,'-c:a','libmp3lame','-b:a','160k',join(output,language + '.mp3')]);
  console.log(language, inputs);
}
