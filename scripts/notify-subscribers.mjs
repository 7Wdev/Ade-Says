/**
 * Sends one push notification for every article that a push to main has added.
 *
 * Runs on Node alone, so the workflow needs no install step. Environment:
 *   ONESIGNAL_APP_ID, ONESIGNAL_REST_API_KEY   credentials from the repository secrets
 *   BEFORE_SHA, AFTER_SHA                      the pushed range
 *   POST_SLUG                                  notify about this article instead (manual run)
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const SITE = 'https://ade-says.vercel.app';
const ENDPOINT = 'https://api.onesignal.com/notifications';
const POST_FILE = /^src\/content\/posts\/([^/]+)\/index\.md$/;
const NO_COMMIT = /^0*$/;

/** Reads `git diff --name-status`. Edited and renamed articles were announced when they were new. */
export function findNewPosts(nameStatus) {
  return nameStatus.split('\n').flatMap((line) => {
    const [status, path] = line.split('\t');
    const slug = POST_FILE.exec(path ?? '')?.[1];
    return status === 'A' && slug ? [slug] : [];
  });
}

/** The site's front matter is a flat list of `key: value` lines. */
export function readFrontmatter(markdown) {
  const [, block = ''] = /^---\r?\n([\s\S]*?)\r?\n---/.exec(markdown) ?? [];
  return Object.fromEntries(block.split(/\r?\n/).flatMap((line) => {
    const match = /^([A-Za-z]\w*):\s*(.*?)\s*$/.exec(line);
    return match ? [[match[1], match[2].replace(/^(["'])(.*)\1$/, '$2')]] : [];
  }));
}

/** OneSignal answers a repeated key with the first result, so re-running a job cannot notify twice. */
export function createIdempotencyKey(value) {
  const hex = createHash('sha256').update(value).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export function buildNotification({ appId, idempotencyKey, post, slug }) {
  const icon = `${SITE}/icons/icon-192.png`;
  return {
    app_id: appId,
    idempotency_key: createIdempotencyKey(idempotencyKey ?? `new-post:${slug}`),
    included_segments: ['Total Subscriptions'],
    name: `New Post: ${post.title}`,
    headings: { en: '\u{1F4DD} New on Ade Says' },
    contents: { en: post.excerpt ? `${post.title} \u2014 ${post.excerpt}` : post.title },
    url: `${SITE}/post/${slug}`,
    chrome_web_icon: icon,
    firefox_icon: icon,
  };
}

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** Deployment addresses are private. The public article is what a reader opens, so wait for that. */
export async function waitForPost(slug, { fetch = globalThis.fetch, pause = wait, attempts = 90, version = '' } = {}) {
  const url = `${SITE}/post/${slug}?${new URLSearchParams({ notify: version })}`;
  let lastResult = 'no answer';
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (attempt) await pause(10_000);
    try {
      const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(20_000) });
      if (response.ok) return;
      lastResult = `HTTP ${response.status}`;
    } catch (error) {
      lastResult = error.message;
    }
  }
  throw new Error(`/post/${slug} did not go live in time (${lastResult}).`);
}

/** A request without recipients is also answered with HTTP 200, so the body decides. */
export async function sendNotification(notification, { apiKey, fetch = globalThis.fetch, pause = wait }) {
  let failure;
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await pause(5_000 * 2 ** attempt);
    let response;
    try {
      response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { Authorization: `Key ${apiKey}`, 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify(notification),
        signal: AbortSignal.timeout(30_000),
      });
    } catch (error) {
      failure = error.message;
      continue;
    }
    const text = await response.text();
    let result = {};
    try {
      result = JSON.parse(text);
    } catch {
      // Keep the raw text for the message below.
    }
    if (response.ok && result.id) return result;
    failure = `HTTP ${response.status}: ${result.errors ? JSON.stringify(result.errors) : text.slice(0, 500)}`;
    // Only an overloaded or failing server can answer the same request differently.
    if (response.status !== 429 && response.status < 500) break;
  }
  throw new Error(`OneSignal did not accept the notification. ${failure}`);
}

function readNewPosts({ BEFORE_SHA = '', AFTER_SHA = 'HEAD' }) {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
  let before = BEFORE_SHA;
  try {
    if (NO_COMMIT.test(before)) throw new Error('The branch is new.');
    git('cat-file', '-e', `${before}^{commit}`);
  } catch {
    before = `${AFTER_SHA}~1`;
  }
  return findNewPosts(git('diff', '--name-status', '-M', '--diff-filter=AR', before, AFTER_SHA, '--', 'src/content/posts'));
}

async function run(env) {
  const { ONESIGNAL_APP_ID: appId, ONESIGNAL_REST_API_KEY: apiKey, AFTER_SHA, GITHUB_RUN_ID, POST_SLUG } = env;
  const slugs = POST_SLUG ? [POST_SLUG] : readNewPosts(env);
  if (!slugs.length) {
    console.log('This push adds no article, so there is nothing to announce.');
    return;
  }
  if (!appId || !apiKey) throw new Error('ONESIGNAL_APP_ID and ONESIGNAL_REST_API_KEY must be set as repository secrets.');

  for (const slug of slugs) {
    const file = `src/content/posts/${slug}/index.md`;
    if (!/^[\w-]+$/.test(slug) || !existsSync(file)) throw new Error(`There is no article called "${slug}".`);
    const post = readFrontmatter(readFileSync(file, 'utf8'));
    if (!post.title) throw new Error(`${file} has no title.`);
    await waitForPost(slug, { version: AFTER_SHA });
    // A manual run is a deliberate repeat, but re-running that same run still sends only once.
    const idempotencyKey = POST_SLUG ? `manual:${slug}:${GITHUB_RUN_ID}` : undefined;
    const { id } = await sendNotification(buildNotification({ appId, idempotencyKey, post, slug }), { apiKey });
    console.log(`Announced "${post.title}" (notification ${id}).`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run(process.env).catch((error) => {
    console.error(`::error::${error.message}`);
    process.exitCode = 1;
  });
}
