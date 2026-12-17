import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chaptersFor, encode, runModel } from './align.mjs';
import { renderedTargets, timeline } from './timeline.mjs';

const [, , slug, language, mode = 'stage'] = process.argv;
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug ?? '') || !['en', 'ar'].includes(language) ||
    !['stage', 'asr', 'publish', 'check'].includes(mode)) {
  throw Error('Expected <post-slug> en|ar [asr|stage|publish|check]');
}

const post = join('src/content/posts', slug);
const source = join('narration', slug);
const stage = join('.cache/narration', slug, language);
const mp3 = join(post, 'audios', language, 'full.mp3');
const json = join(post, 'transcripts', language + '.json');
const targets = await renderedTargets(slug, language);

if (mode === 'check') {
  const { count, cues } = JSON.parse(readFileSync(json, 'utf8'));
  if (!existsSync(mp3) || count !== targets.length || !cues.length ||
      cues.some(([start, end, index], i) => !(start >= (cues[i - 1]?.[1] ?? 0) &&
        end > start && Number.isInteger(index) && index >= 0 && index < count))) throw Error('Invalid narration assets');
  console.log(language, count, 'targets,', cues.length, 'cues');
} else {
  const chapters = chaptersFor(source, language);
  mkdirSync(stage, { recursive: true });
  writeFileSync(join(stage, 'targets.json'), JSON.stringify(targets, null, 2));
  if (mode === 'asr') {
    runModel(chapters, stage, 'asr');
  } else {
    const dictionary = join(source, language + '.json');
    const replacements = existsSync(dictionary) ? JSON.parse(readFileSync(dictionary, 'utf8')) : {};
    const title = chapters[0].text.split('\n')[0];
    const words = runModel(chapters, stage, 'align');
    const data = timeline(targets, words, title, replacements);
    writeFileSync(join(stage, 'timeline.json'), JSON.stringify(data) + '\n');
    encode(chapters, join(stage, 'full.mp3'));
    console.log(stage, data.count, 'targets', data.cues.at(-1)[1], 'ms');
    if (mode === 'publish') {
      mkdirSync(join(post, 'audios', language), { recursive: true });
      mkdirSync(join(post, 'transcripts'), { recursive: true });
      copyFileSync(join(stage, 'full.mp3'), mp3);
      copyFileSync(join(stage, 'timeline.json'), json);
    }
  }
}
