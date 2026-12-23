import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildNotification,
  createIdempotencyKey,
  findNewPosts,
  readFrontmatter,
  sendNotification,
  waitForPost,
} from './notify-subscribers.mjs';

const pause = async () => undefined;
const answer = (status, body) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });

/** Answers each request with the next response and records what was asked. */
function mockFetch(...responses) {
  const requests = [];
  const fetch = async (url, options) => {
    requests.push({ url, ...options });
    const next = responses[Math.min(requests.length, responses.length) - 1];
    if (next instanceof Error) throw next;
    return next.clone();
  };
  return { fetch, requests };
}

test('every added article is announced, but edits, renames and other files are not', () => {
  assert.deepEqual(findNewPosts([
    'A\tsrc/content/posts/03-waves/index.md',
    'A\tsrc/content/posts/03-waves/banner.webp',
    'M\tsrc/content/posts/02-steganography/index.md',
    'R087\tsrc/content/posts/old/index.md\tsrc/content/posts/new/index.md',
    'A\tsrc/content/posts/04-light/index.md',
    'A\tsrc/content/posts/04-light/notes/index.md',
    '',
  ].join('\n')), ['03-waves', '04-light']);
  assert.deepEqual(findNewPosts(''), []);
});

test('front matter keeps colons, quotes inside the text and Windows line endings', () => {
  assert.deepEqual(readFrontmatter('---\r\ntitle: "Light: a \'short\' story"\r\nexcerpt: It\'s here\r\ntitleAr: ضوء\r\n---\r\n\r\ntitle: body\r\n'), {
    title: "Light: a 'short' story",
    excerpt: "It's here",
    titleAr: 'ضوء',
  });
  assert.deepEqual(readFrontmatter('No front matter'), {});
});

test('the same article always has the same valid UUID', () => {
  const key = createIdempotencyKey('new-post:03-waves');
  assert.match(key, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(createIdempotencyKey('new-post:03-waves'), key);
  assert.notEqual(createIdempotencyKey('new-post:04-light'), key);
});

test('a notification links to the article and leaves out a missing excerpt', () => {
  const notification = buildNotification({ appId: 'app', post: { title: 'Waves', excerpt: 'Up and down' }, slug: '03-waves' });
  assert.equal(notification.url, 'https://ade-says.vercel.app/post/03-waves');
  assert.equal(notification.contents.en, 'Waves \u2014 Up and down');
  assert.equal(notification.idempotency_key, createIdempotencyKey('new-post:03-waves'));
  assert.doesNotMatch(JSON.stringify(notification), /\.svg/, 'browsers cannot show SVG notification images');
  assert.equal(buildNotification({ appId: 'app', post: { title: 'Waves' }, slug: '03-waves' }).contents.en, 'Waves');
});

test('sending waits until the public article answers', async () => {
  const { fetch, requests } = mockFetch(answer(404, ''), new Error('offline'), answer(200, 'ok'));
  await waitForPost('03-waves', { fetch, pause, version: 'abc' });
  assert.equal(requests.length, 3);
  assert.equal(requests[0].url, 'https://ade-says.vercel.app/post/03-waves?notify=abc');
  await assert.rejects(waitForPost('03-waves', { fetch: mockFetch(answer(404, '')).fetch, pause, attempts: 2 }), /HTTP 404/);
});

test('temporary failures are retried with the same request', async () => {
  const { fetch, requests } = mockFetch(new Error('reset'), answer(503, 'busy'), answer(429, {}), answer(200, { id: 'sent' }));
  assert.deepEqual(await sendNotification({ idempotency_key: 'key' }, { apiKey: 'secret', fetch, pause }), { id: 'sent' });
  assert.equal(requests.length, 4);
  assert.equal(new Set(requests.map(({ body }) => body)).size, 1);
  assert.equal(requests[0].headers.Authorization, 'Key secret');
});

test('a rejected notification fails the run, even when OneSignal answers with HTTP 200', async () => {
  for (const response of [
    answer(200, { id: '', errors: ['All included players are not subscribed'] }),
    answer(400, { errors: ['Segment not found'] }),
    answer(403, 'Access denied'),
  ]) {
    const { fetch, requests } = mockFetch(response);
    await assert.rejects(sendNotification({}, { apiKey: 'secret', fetch, pause }), /not subscribed|Segment not found|Access denied/);
    assert.equal(requests.length, 1, 'repeating a rejected request cannot help');
  }
});
