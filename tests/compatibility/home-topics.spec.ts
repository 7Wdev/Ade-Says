import { expect, test } from '@playwright/test';
import sharp from 'sharp';

test('expanded Topics keep the Material aspect ratio and titles inside the panel', async ({ page }) => {
  await page.goto('/');
  await page.addStyleTag({ content: '.immersive-gallery * { transition: none !important; }' });
  await page.locator('.immersive-gallery').scrollIntoViewIfNeeded();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 390, 768, 769, 1024, 1025, 1180, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const failures = await page.locator('.gallery-panel').evaluateAll(panels => {
      const errors: string[] = [];
      for (const panel of panels) {
        const button = panel.querySelector('button')!;
        button.click();
        const box = panel.getBoundingClientRect();
        const mask = panel.querySelector('.gallery-panel-mask')!.getBoundingClientRect();
        const title = panel.querySelector('h3')!;
        const label = title.getBoundingClientRect();
        const side = Math.min(box.width, box.height);
        if (!panel.hasAttribute('data-expanded') || Math.abs(mask.width - side) > 1 ||
            Math.abs(mask.height - side) > 1 || Math.abs(mask.x * 2 + mask.width - box.left - box.right) > 2 ||
            Math.abs(mask.y * 2 + mask.height - box.top - box.bottom) > 2 ||
            getComputedStyle(panel.querySelector('img')!).objectFit !== 'cover' ||
            title.scrollWidth > title.clientWidth + 1 || label.left < box.left || label.right > box.right ||
            label.top < box.top || label.bottom > box.bottom) errors.push(title.textContent ?? '');
      }
      return errors;
    });
    expect(failures, 'viewport ' + width).toEqual([]);
  }
});

test('Topics keeps a dark surface inside the animated crop during a slow download', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { promise: stalled, resolve: release } = Promise.withResolvers<void>();
  await page.route('**/uq/f.webp', async (route) => {
    await stalled;
    await route.continue();
  });
  // Playwright photographs WebKit only after the load event, which would wait for the stalled file.
  await page.route('/', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replaceAll('loading="eager"', 'loading="lazy"');
    await route.fulfill({ response, body });
  });
  const panel = page.locator('.gallery-panel[data-hover-shape="pixel-triangle"]');
  const image = panel.locator('img');
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await panel.scrollIntoViewIfNeeded();
    await panel.locator('button').press('Enter');
    await expect(panel).toHaveCSS('flex-grow', '6');
    await expect(image).toHaveJSProperty('naturalWidth', 0);
    const capture = await panel.screenshot({ scale: 'css', animations: 'disabled' });
    const pixel = await sharp(capture).extract({ top: 158, left: 130, width: 1, height: 1 }).removeAlpha().raw().toBuffer();
    expect(Math.max(...pixel)).toBeLessThan(100);
  } finally {
    release();
  }
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(panel.locator('.gallery-panel-mask')).toHaveAttribute('data-shape', 'pixel-triangle');
});

test('Topics preserves shape and selection for touch, mouse, and keyboard', async ({ page }, testInfo) => {
  await page.goto('/');
  const gallery = page.locator('.immersive-gallery');
  const economics = gallery.getByRole('button', { name: 'Economics', exact: true });
  const design = gallery.getByRole('button', { name: 'Art / Design', exact: true });
  const panel = gallery.locator('.gallery-panel[data-hover-shape="pixel-triangle"]');
  const shape = panel.locator('.gallery-panel-mask');
  await gallery.scrollIntoViewIfNeeded();
  await expect(economics).toHaveAttribute('aria-expanded', 'false');

  if (testInfo.project.use.hasTouch) {
    const initialHeight = await panel.evaluate((element) => element.clientHeight);
    await economics.tap();
    await expect(panel).toHaveCSS('transition-property', /flex/);
    await expect(panel.locator('.gallery-img')).toHaveCount(1);
    // Chromium and Firefox zoom through a registered property, WebKit through the transform itself.
    await expect(panel.locator('.gallery-img')).toHaveCSS('transition-property', /transform|--topic-zoom/);
    await expect(economics).toHaveAttribute('aria-expanded', 'true');
    await expect(shape).toHaveAttribute('data-shape', 'pixel-triangle');
    await expect.poll(() => panel.evaluate((element) => element.clientHeight)).toBeGreaterThan(initialHeight);
    await expect(panel).toHaveCSS('flex-grow', '6');
    await design.tap();
    await expect(design).toHaveAttribute('aria-expanded', 'true');
    await expect(economics).toHaveAttribute('aria-expanded', 'false');
    await design.tap();
    await expect(design).toHaveAttribute('aria-expanded', 'false');
  } else {
    await economics.hover();
    await expect(economics).toHaveAttribute('aria-expanded', 'true');
    await expect(shape).toHaveAttribute('data-shape', 'pixel-triangle');
    await expect(panel).toHaveCSS('transition-property', /flex/);
    const outside = await gallery.boundingBox();
    if (!outside) throw new Error('Topics gallery is missing');
    await page.mouse.move(4, outside.y + 16);
    await expect(economics).toHaveAttribute('aria-expanded', 'false');
  }

  await economics.focus();
  await economics.press('Enter');
  await expect(economics).toHaveAttribute('aria-expanded', 'true');
  await expect(shape).toHaveAttribute('data-shape', 'pixel-triangle');
  await economics.press('Escape');
  await expect(economics).toHaveAttribute('aria-expanded', 'false');
  await expect(economics).toBeFocused();
});

test('rapid changes between Topics retain the selected artwork throughout the resize', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const gallery = page.locator('.immersive-gallery');
  await gallery.scrollIntoViewIfNeeded();
  await expect(gallery.locator('.gallery-img[data-ready]')).toHaveCount(7);
  await gallery.evaluate(async (element) => {
    const buttons = element.querySelectorAll('button');
    for (const index of [5, 3, 0, 5, 3]) {
      buttons[index].click();
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
  });
  const design = gallery.locator('[data-hover-shape="pixel-circle"]');
  await expect(gallery.locator('[aria-expanded="true"]')).toHaveCount(1);
  await expect(design.locator('button')).toHaveAttribute('aria-expanded', 'true');
  await expect(design).toHaveCSS('flex-grow', '6');
  await expect(design.locator('.gallery-panel-mask')).toHaveAttribute('data-shape', 'pixel-circle');
});

test('opening and closing a Topics card never moves a picture to another layer', async ({ browserName, page }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium reports its layers.');
  await page.goto('/');
  const gallery = page.locator('.immersive-gallery');
  await gallery.evaluate((element) => element.scrollIntoView({ block: 'center' }));
  await expect(gallery.locator('.gallery-img[data-ready]')).toHaveCount(7);

  // A phone draws a picture again when it enters or leaves a layer, which shows as a flicker.
  const inGallery = new Set<string>();
  const session = await page.context().newCDPSession(page);
  const { root } = await session.send('DOM.getDocument', { depth: -1 });
  const topics = await session.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '.immersive-gallery, .immersive-gallery *' });
  const nodes = new Set(await Promise.all(topics.nodeIds.map(async (nodeId) => (
    (await session.send('DOM.describeNode', { nodeId })).node.backendNodeId
  ))));
  session.on('LayerTree.layerTreeDidChange', ({ layers = [] }) => {
    for (const { backendNodeId, layerId } of layers) if (backendNodeId && nodes.has(backendNodeId)) inGallery.add(layerId);
  });
  await session.send('LayerTree.enable');

  const panel = gallery.locator('.gallery-panel').nth(2);
  await panel.locator('button').press('Enter');
  await expect(panel).toHaveCSS('flex-grow', '6');
  await panel.locator('button').press('Escape');
  await expect(panel).toHaveCSS('flex-grow', '1');
  expect([...inGallery]).toEqual([]);
});

test('Topics has its final collapsed crop before JavaScript loads', async ({ browser, baseURL, page }) => {
  await page.goto('/');
  const getCrop = (target: typeof page) => target.locator('.gallery-panel-mask').first().evaluate((mask) => ({
    path: getComputedStyle(mask).clipPath,
    fit: getComputedStyle(mask.querySelector('img')!).objectFit,
  }));

  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const staticPage = await context.newPage();
    await staticPage.goto('/');
    const crop = await getCrop(staticPage);
    // A closed card draws no outline. Its shape would lie outside the panel and only cost time.
    expect(crop.path).toBe('none');
    expect(crop).toEqual(await getCrop(page));
  } finally {
    await context.close();
  }
});
