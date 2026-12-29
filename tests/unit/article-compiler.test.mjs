import assert from 'node:assert/strict';
import test from 'node:test';
import { compileArticle } from '../../src/features/article/compile/compile-article.ts';
import { splitArticle } from '../../src/features/article/compile/split-article.ts';

function* elements(nodes) {
  for (const node of nodes) {
    if (typeof node === 'string') continue;
    yield node;
    yield* elements(node[2]);
  }
}

test('compiled reader keeps KaTeX, inline markup and the original bookmark key length', () => {
  const source = '## الحساب\n\nقيمة $2^7$ هي **128**. <bdi dir="ltr">RGB</bdi>';
  const document = JSON.parse(JSON.stringify(compileArticle(source)));
  assert.equal(document.length, source.length);
  assert.equal(document.hasMath, true);
  assert.deepEqual(document.headings, [{ label: 'الحساب', level: 2 }]);
  const nodes = [...elements(document.blocks[0].nodes)];
  assert.ok(nodes.some(([tag, props]) => tag === 'bdi' && props.dir === 'ltr'));
  assert.ok(nodes.some(([tag, , children]) => tag === 'annotation' && children[0] === '2^7'));
  assert.ok(nodes.some(([tag, , children]) => tag === 'strong' && children[0] === '128'));
});

test('compiled pages preserve deferred boundaries, responsive heights and live sandbox text', () => {
  const demo = '<div>Keep & preserve</div>';
  const source = 'A sentence. '.repeat(600) + '\n\n```html-live\n' + demo + '\n```';
  const compiled = compileArticle(source);
  const chunks = splitArticle(source);
  assert.equal(compiled.hasMath, false);
  assert.ok(compiled.blocks.length > 1);
  assert.deepEqual(compiled.blocks.map(b => b.id), chunks.map(chunk => chunk.id));
  assert.deepEqual(compiled.blocks.at(-1).heights, { compact: 578, regular: 499, wide: 392 });
  const code = [...elements(compiled.blocks.at(-1).nodes)].find(([tag]) => tag === 'code');
  assert.equal(code[1].className, 'language-html-live');
  assert.deepEqual(code[2], [demo + '\n']);
});
