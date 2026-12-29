// Drafts the spoken text of an article: npm run narration:prepare -- <post-slug>
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseBilingualContent } from '../../src/lib/content/bilingual-content.ts';
import { parseMarkdownDocument } from '../../src/lib/content/post-parser.ts';
import { fromRoot } from '../project-files.mjs';
import { assertSlug, readDictionary } from './narration-files.mjs';

const MAX_CHAPTER_LENGTH = 2200;
const NOTATION = /^```[^\n]*\n([^]*?)^```|\$\$([^]*?)\$\$|`([^`]+)`|\$([^$]+)\$/gm;
const MARKUP = /[<>$`\\^#&]/;

/** Replaces formulas and code with their spoken form, and marks the ones that have none yet. */
function toSpokenText(body, dictionary) {
  const unresolved = [];
  const speak = (_match, ...groups) => {
    const notation = groups.slice(0, 4).find((group) => group !== undefined).trim();
    if (Object.hasOwn(dictionary, notation)) return dictionary[notation];
    return `[REVIEW ${unresolved.push(notation)}]`;
  };

  const text = body
    .replaceAll('\r', '')
    .replace(/^```html-live[^]*?^```\s*$/gm, '')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(NOTATION, speak)
    .replace(/^#{1,6} +(.+)$/gm, (_match, heading) => heading + (/[.!?؟]$/.test(heading) ? '' : '.'))
    .replace(/^[-*] /gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1');
  return { text, unresolved };
}

/** Keeps paragraphs whole. */
function splitChapters(title, text) {
  const chapters = [title];
  for (const paragraph of text.split(/\n\s*\n/).filter(Boolean)) {
    const chapter = chapters.at(-1);
    const isFull = chapter !== title && chapter.length + paragraph.length > MAX_CHAPTER_LENGTH;
    if (isFull) chapters.push(paragraph);
    else chapters[chapters.length - 1] = `${chapter}\n\n${paragraph}`;
  }
  return chapters;
}

const slug = assertSlug(process.argv[2]);
const post = fromRoot('src/content/posts', slug);
if (readdirSync(post).filter((file) => file.endsWith('.md')).length !== 1) {
  throw new Error('A post with several pages needs one timeline for each page. Prepare it by hand.');
}

const { content, fields } = parseMarkdownDocument(readFileSync(`${post}/index.md`, 'utf8'));
const titles = { ar: fields.titleAr, en: fields.title };
const drafts = `.cache/narration/${slug}/draft`;
mkdirSync(fromRoot(drafts), { recursive: true });

for (const [language, body] of Object.entries(parseBilingualContent(content))) {
  if (!body) continue;
  if (!titles[language]) throw new Error(`The post has no ${language} title.`);

  const { text, unresolved } = toSpokenText(body, readDictionary(slug, language));
  const chapters = splitChapters(titles[language], text);
  chapters.forEach((chapter, index) => {
    writeFileSync(fromRoot(drafts, `${language}-${index + 1}.txt`), `${chapter.trim()}\n`);
  });
  writeFileSync(fromRoot(drafts, `${language}-review.json`), JSON.stringify(unresolved, null, 2));
  console.log(`${drafts}: ${language}, ${chapters.length} chapters, ${unresolved.length} unresolved expressions`);

  if (unresolved.length > 0 || MARKUP.test(text)) {
    console.error(`Resolve the notation and read the ${language} draft before you record it.`);
    process.exitCode = 1;
  }
}
