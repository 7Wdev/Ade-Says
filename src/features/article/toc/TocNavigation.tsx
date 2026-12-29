import '@m3e/web/toc';
import type { M3eTocElement } from '@m3e/web/toc';
import { useLayoutEffect, useRef } from 'react';
import type { ArticleLang } from '@/types/content';
import { ARTICLE_LABELS } from '../article-labels';
import { trackSections } from './track-sections';
import { DRAWER_QUERY } from './useTocDrawer';

interface TocNavigationProps {
  readonly isOpen: boolean;
  readonly lang: ArticleLang;
  readonly onClose: () => void;
  readonly onReady: () => void;
}

export function TocNavigation({ isOpen, lang, onClose, onReady }: TocNavigationProps) {
  const tocRef = useRef<M3eTocElement>(null);
  const labels = ARTICLE_LABELS[lang].toc;

  useLayoutEffect(() => {
    const toc = tocRef.current;
    const article = document.getElementById('article-page-content');
    if (!toc?.shadowRoot || !article) return;
    return trackSections({ article, onNavigate: onClose, onReady, toc, tocRoot: toc.shadowRoot });
  }, [onClose, onReady]);

  useLayoutEffect(() => {
    const toc = tocRef.current;
    const drawer = toc?.closest<HTMLElement>('.article-toc-rail');
    if (!toc || !drawer) return;

    const query = window.matchMedia(DRAWER_QUERY);
    const updateInert = () => toc.toggleAttribute('inert', query.matches && !isOpen);
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !isOpen || !query.matches || event.defaultPrevented) return;
      event.preventDefault();
      onClose();
      drawer.querySelector<HTMLElement>('.article-toc-toggle')?.focus({ preventScroll: true });
    };

    updateInert();
    query.addEventListener('change', updateInert);
    drawer.addEventListener('keydown', closeOnEscape);
    return () => {
      query.removeEventListener('change', updateInert);
      drawer.removeEventListener('keydown', closeOnEscape);
    };
  }, [isOpen, onClose]);

  return (
    <m3e-toc
      aria-label={labels.label}
      className="article-toc"
      for="article-toc-source"
      id="article-toc-navigation"
      max-depth={3}
      onClick={onClose}
      ref={tocRef}
    >
      <span slot="overline">{labels.overline}</span>
      <span slot="title">{labels.title}</span>
    </m3e-toc>
  );
}
