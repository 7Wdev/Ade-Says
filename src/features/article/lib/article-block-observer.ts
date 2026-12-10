import { ARTICLE_ROOT_MARGIN } from './article-virtualization';

const pendingBlocks = new Map<Element, () => void>();
let observer: IntersectionObserver | undefined;

/** Shares one observer for pending chunks and stops tracking each chunk after its first entry. */
export function observeArticleBlock(block: Element, onApproach: () => void): () => void {
  if (typeof IntersectionObserver === 'undefined') {
    const frame = window.requestAnimationFrame(onApproach);
    return () => window.cancelAnimationFrame(frame);
  }

  const blockObserver = observer ??= new IntersectionObserver((entries, source) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      const revealBlock = pendingBlocks.get(target);
      pendingBlocks.delete(target);
      source.unobserve(target);
      revealBlock?.();
    }
  }, { rootMargin: ARTICLE_ROOT_MARGIN });

  pendingBlocks.set(block, onApproach);
  blockObserver.observe(block);
  return () => {
    pendingBlocks.delete(block);
    blockObserver.unobserve(block);
  };
}
