// Writes the texts for recording this article. Review them before you use them.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseBilingualContent } from '../../../src/lib/content/bilingual-content.ts';
import { parseMarkdownDocument } from '../../../src/lib/content/post-parser.ts';
import { fromRoot } from '../../project-files.mjs';
import { CODE_WALKTHROUGH, NOTATION, POWERS_TABLE } from './spoken-notation.mjs';

const CHAPTER_START = /(?=^Pixels and Hex|^البكسلات والـ|^The Trick: Merge|^الخدعة: دمج)/m;
const MARKUP = /[<$`\\^#&]/;

function speak(notation, language) {
  if (!Object.hasOwn(NOTATION, notation)) throw new Error(`Write down how "${notation}" is spoken.`);
  return NOTATION[notation][language];
}

function toSpokenText(body, language) {
  return body
    .replace(/```html-live[^]*?```/g, '')
    .replace(/```js[^]*?```/g, CODE_WALKTHROUGH[language])
    .replace(/\$\$[^]*?\$\$/g, POWERS_TABLE[language])
    .replace(/!\[.*?\]\(.*?\)|<div class="stego-photo-pair"[^]*?<\/div>|<\/?(?:span|bdi)[^>]*>|\*/g, '')
    .replace(/`([^`]+)`|\$([^$]+)\$/g, (_match, code, math) => speak(code ?? math, language))
    .replace(/RGB/g, speak('RGB', language))
    .replace(/on\/off/g, language === 'ar' ? 'تشغيل أو إيقاف' : 'on or off')
    .replace(/World War II/g, 'World War Two')
    .replace(/هاذ الون/g, 'هاد اللّون')
    .replace(/^#+ (.+)$/gm, (_match, heading) => heading + (/[.!?؟]$/.test(heading) ? '' : '.'))
    .replace(/^- /gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const markdown = readFileSync(fromRoot('src/content/posts/02-steganography/index.md'), 'utf8').replaceAll('\r', '');
const { content, fields } = parseMarkdownDocument(markdown);
const titles = { en: fields.title, ar: fields.titleAr };

for (const [language, body] of Object.entries(parseBilingualContent(content))) {
  const text = toSpokenText(body, language);
  if (MARKUP.test(text)) throw new Error(`The ${language} text still contains markup.`);

  const chapters = `${titles[language]}\n\n${text}`.split(CHAPTER_START);
  if (chapters.length !== 3) throw new Error('The headings of the article have changed.');
  chapters.forEach((chapter, index) => {
    const name = `${language}-${index + 1}.txt`;
    writeFileSync(fromRoot('narration/02-steganography', name), `${chapter.trim()}\n`);
    console.log(name, chapter.split(/\s+/).length, 'words');
  });
}
