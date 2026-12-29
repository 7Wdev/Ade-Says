import '@m3e/web/divider';
import type { ArticleLang, PostReaderPage } from '@/types/content';

interface ArticlePaginationProps {
  readonly lang: ArticleLang;
  readonly onSelect: (pageIndex: number) => void;
  readonly pages: readonly PostReaderPage[];
  readonly selectedIndex: number;
}

export function ArticlePagination({ lang, onSelect, pages, selectedIndex }: ArticlePaginationProps) {
  return (
    <>
      <m3e-divider className="article-page-divider" />
      <nav className="article-page-nav" aria-label="Article pages">
        <span className="article-page-nav-label">Pages</span>
        <div className="article-page-nav-buttons">
          {pages.map((page, index) => (
            <m3e-button
              aria-current={index === selectedIndex ? 'page' : undefined}
              key={page.id}
              onClick={() => onSelect(index)}
              selected={index === selectedIndex}
              shape="square"
              size="extra-small"
              toggle
              type="button"
              variant="tonal"
            >
              {(lang === 'ar' && page.labelAr) || page.label}
            </m3e-button>
          ))}
        </div>
      </nav>
    </>
  );
}
