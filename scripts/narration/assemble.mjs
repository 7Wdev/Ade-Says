// Joins and times the recordings of an article: npm run narration:assemble -- <post-slug> en|ar [mode]
//   asr      writes down what the model hears
//   stage    builds the audio and its timeline in .cache (default)
//   publish  also copies both next to the post
//   check    checks the published files
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fromRoot } from '../project-files.mjs';
import { encodeMp3, readChapters, runModel } from './align.mjs';
import { assertSlug, readDictionary } from './narration-files.mjs';
import { buildTimeline, readTargets } from './timeline.mjs';

const [, , slug, language, mode = 'stage'] = process.argv;
assertSlug(slug);
if (!['en', 'ar'].includes(language) || !['asr', 'stage', 'publish', 'check'].includes(mode)) {
  throw new Error('Expected <post-slug> en|ar [asr|stage|publish|check].');
}

const post = fromRoot('src/content/posts', slug);
const published = {
  audio: join(post, 'audios', language, 'full.mp3'),
  timeline: join(post, 'transcripts', `${language}.json`),
};
const stage = fromRoot('.cache/narration', slug, language);
const staged = {
  audio: join(stage, 'full.mp3'),
  targets: join(stage, 'targets.json'),
  timeline: join(stage, 'timeline.json'),
};

function checkPublished(targets) {
  const { count, cues } = JSON.parse(readFileSync(published.timeline, 'utf8'));
  const areCuesValid = cues.length > 0 && cues.every(([start, end, target], index) => (
    start >= (cues[index - 1]?.[1] ?? 0)
    && end > start
    && Number.isInteger(target) && target >= 0 && target < count
  ));
  if (!existsSync(published.audio) || count !== targets.length || !areCuesValid) {
    throw new Error(`The ${language} narration does not match the article.`);
  }
  console.log(language, count, 'targets,', cues.length, 'cues');
}

function stageNarration(chapters, targets) {
  const [title] = chapters[0].text.split('\n');
  const words = runModel(chapters, stage, 'align');
  const timeline = buildTimeline(targets, words, title, readDictionary(slug, language));
  writeFileSync(staged.timeline, `${JSON.stringify(timeline)}\n`);
  encodeMp3(chapters, staged.audio);
  console.log(stage, timeline.count, 'targets', timeline.cues.at(-1)[1], 'ms');
}

function publish() {
  for (const kind of ['audio', 'timeline']) {
    mkdirSync(dirname(published[kind]), { recursive: true });
    copyFileSync(staged[kind], published[kind]);
  }
}

const targets = await readTargets(slug, language);
if (mode === 'check') {
  checkPublished(targets);
} else {
  const chapters = readChapters(fromRoot('narration', slug), language);
  mkdirSync(stage, { recursive: true });
  writeFileSync(staged.targets, JSON.stringify(targets, null, 2));

  if (mode === 'asr') runModel(chapters, stage, 'asr');
  else stageNarration(chapters, targets);
  if (mode === 'publish') publish();
}
