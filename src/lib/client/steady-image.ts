/** Decodes the picture and paints it in sync afterwards, so it never misses a frame. */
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

export function steadyImages(root: ParentNode | null) {
  for (const image of root?.querySelectorAll('img') ?? []) void steadyImage(image);
}
