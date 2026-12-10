import { expect, test } from '@playwright/test';
import { clockDigitPatterns, normalizeClockAngle, type ClockDigit } from '../../src/features/home/model/analogue-clock-model';

test.use({ locale: 'en-US', timezoneId: 'UTC' });

test('the local clock updates its accessible time and hand positions across midnight', async ({ page }) => {
  const clockRequests: string[] = [];
  page.on('request', (request) => {
    const pathname = new URL(request.url()).pathname;
    if (/\/_astro\/(?:analogue-clock|client|react(?:-dom)?|jsx-runtime)\..+\.js$/.test(pathname)) {
      clockRequests.push(pathname);
    }
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date('2026-04-28T23:59:00Z') });
  await page.goto('/');

  const clock = page.locator('.analogue-grid-clock-time');
  await expect(clock.locator('.clock-accessible-time')).toHaveText('Loading your local time');
  await expect.poll(() => clockRequests).toEqual([expect.stringMatching(/\/_astro\/analogue-clock\..+\.js$/)]);
  await clock.scrollIntoViewIfNeeded();
  await expect(clock.locator('.clock-accessible-time')).toContainText('23:59');
  expect(clockRequests).toEqual([expect.stringMatching(/\/_astro\/analogue-clock\..+\.js$/)]);
  await page.clock.pauseAt(new Date('2026-04-28T23:59:45Z'));
  const faces = clock.locator('.analogue-clock-face');
  await expect(faces).toHaveCount(24);

  const handPositions = () => faces.evaluateAll((elements) => elements.map((face) => (
    Array.from(face.querySelectorAll<HTMLElement>('.analogue-clock-hand'), (hand) => (
      Number(/rotate\(([-\d.]+)deg\)/.exec(hand.style.transform)?.[1] ?? NaN)
    )).map((angle) => ((angle % 360) + 360) % 360).sort((a, b) => a - b)
  )));
  const expectedPositions = (digits: readonly ClockDigit[]) => digits.flatMap((digit) => (
    clockDigitPatterns[digit].map((pair) => pair.map(normalizeClockAngle).sort((a, b) => a - b))
  ));

  await expect.poll(handPositions).toEqual(expectedPositions([2, 3, 5, 9]));
  await page.clock.fastForward(15_000);
  await page.clock.runFor(500);
  await expect(clock.locator('.clock-accessible-time')).toContainText('00:00');
  await expect(clock).toHaveAttribute('datetime', /^2026-04-29T00:00:/);
  await expect.poll(handPositions).toEqual(expectedPositions([0, 0, 0, 0]));
});
