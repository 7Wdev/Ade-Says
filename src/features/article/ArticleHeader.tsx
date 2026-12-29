import '@m3e/web/chips';
import '@m3e/web/divider';
import type { ArticleLang, PostMeta } from '@/types/content';
import { ARTICLE_LANGUAGES } from './article-languages';

export function ArticleHeader({ lang, meta }: { readonly lang: ArticleLang; readonly meta: PostMeta }) {
  const title = (lang === 'ar' && meta.titleAr) || meta.title;
  const excerpt = (lang === 'ar' && meta.excerptAr) || meta.excerpt;

  return (
    <header className="article-header" dir={ARTICLE_LANGUAGES[lang].dir}>
      <h1 className="article-title">{title}</h1>
      <div className="article-meta">
        <span>{meta.date}</span> • <span>{meta.author}</span>
      </div>
      {meta.tags && meta.tags.length > 0 && (
        <m3e-chip-set aria-label="Article tags" className="article-tags">
          {meta.tags.map((tag) => (
            <m3e-chip key={tag} variant="outlined">{tag}</m3e-chip>
          ))}
        </m3e-chip-set>
      )}
      {excerpt && <p className="article-excerpt">{excerpt}</p>}
      <m3e-divider className="article-header-divider" />
    </header>
  );
}
