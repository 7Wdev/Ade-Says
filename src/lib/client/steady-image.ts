/**
 * Browsers may leave an `async` picture out of a frame and add it later, both when it scrolls into
 * view and when its size changes. Once the picture is decoded, waiting for it costs nothing, so it
 * can be painted together with its surroundings. Resolves to whether the picture is usable.
 */
export async function steadyImage(image: HTMLImageElement) {
  if (!image.complete) {
    await new Promise<void>((resolve) => {
      image.addEventListener('load', () => resolve(), { once: true });
      image.addEventListener('error', () => resolve(), { once: true });
    });
  }
  if (!image.naturalWidth) return false;
  await image.decode?.().catch(() => undefined);
  image.decoding = 'sync';
  return image.naturalWidth > 0;
}

/** Keep every picture below the given element steady from the moment it has arrived. */
export function steadyImages(root: ParentNode | null) {
  for (const image of root?.querySelectorAll('img') ?? []) void steadyImage(image);
}
