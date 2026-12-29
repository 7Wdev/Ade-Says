import assert from 'node:assert/strict';
import test from 'node:test';
import { buildNotFoundSeo, buildPortfolioSeo } from '../../src/lib/seo/seo-metadata.ts';
import { formatIsoDate } from '../../src/lib/seo/site.ts';

test('SEO helpers emit canonical portfolio and noindex metadata', () => {
  const portfolio = buildPortfolioSeo('/assets/dev.webp');
  const notFound = buildNotFoundSeo('Not Found', 'Missing route', '/missing');

  assert.equal(portfolio.canonicalPath, '/portfolio');
  assert.equal(portfolio.type, 'website');
  assert.equal(notFound.robots, 'noindex,follow');
  assert.equal(formatIsoDate('2026-04-18'), '2026-04-18T00:00:00.000Z');
});
