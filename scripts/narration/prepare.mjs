import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseMarkdownDocument } from '../../src/lib/content/post-parser.ts';
import { parseBilingualContent } from '../../src/features/article/lib/bilingual-content.ts';

const slug = process.argv[2];
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug ?? '')) throw Error('Expected a post slug');
const post = join('src/content/posts', slug);
if (readdirSync(post).filter(file => file.endsWith('.md')).length !== 1) {
  throw Error('Multi-page posts require separate reader timelines. Review the pages manually.');
}
const { fields, content } = parseMarkdownDocument(readFileSync(join(post, 'index.md'), 'utf8'));
const destination = join('.cache/narration', slug, 'draft');
mkdirSync(destination, { recursive: true });

// Drafts deliberately expose unhandled notation. Never feed raw markup to Studio automatically.
for (const [language, body] of Object.entries(parseBilingualContent(content))) {
  if (!body) continue;
  const title = language === 'ar' ? fields.titleAr : fields.title;
  if (!title) throw Error('Missing title for ' + language);
  const path = join('narration', slug, language + '.json');
  const dictionary = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
  const review = [];
  const prose = body.replaceAll('\r', '')
    .replace(/^`{3}html-live[^]*?^`{3}\s*$/gm, '')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^`{3}[^\n]*\n([^]*?)^`{3}|\$\$([^]*?)\$\$|`([^`]+)`|\$([^$]+)\$/gm,
      (_, block, display, code, math) => {
        const key = (block ?? display ?? code ?? math).trim();
        if (Object.hasOwn(dictionary, key)) return dictionary[key];
        review.push(key);
        return '[REVIEW ' + review.length + ']';
      })
    .replace(/^#{1,6} +(.+)$/gm, (_, heading) => heading + (/[.!?؟]$/.test(heading) ? '' : '.'))
    .replace(/^[-*] /gm, '').replace(/\*\*([^*]+)\*\*/g, '$1');
  const parts = [title];
  for (const paragraph of prose.split(/\n\s*\n/).filter(Boolean)) {
    if (parts.at(-1).length + paragraph.length > 2200 && parts.at(-1) !== title) parts.push(paragraph);
    else parts[parts.length - 1] += '\n\n' + paragraph;
  }
  parts.forEach((part, index) => writeFileSync(join(destination, language + '-' + (index + 1) + '.txt'), part.trim() + '\n'));
  writeFileSync(join(destination, language + '-review.json'), JSON.stringify(review, null, 2));
  console.log(destination, language, parts.length, 'chapters,', review.length, 'unresolved expressions');
  if (review.length || /[<>$`\\^#&]/.test(prose)) {
    console.error('Resolve notation and inspect the draft before recording ' + language);
    process.exitCode = 1;
  }
}
