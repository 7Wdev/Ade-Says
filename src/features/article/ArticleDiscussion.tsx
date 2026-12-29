import '@m3e/web/divider';
import { memo, useEffect, useId, useRef, useState } from 'react';
import { whenNear } from '@/lib/client/observe';
import type { ArticleLang } from '@/types/content';
import { ARTICLE_LABELS } from './article-labels';
import { ARTICLE_LANGUAGES } from './article-languages';

const ROOT_MARGIN = '640px 0px';
const GISCUS_OPTIONS = {
  category: 'General',
  categoryId: 'DIC_kwDOSEZEs84C7iup',
  emitMetadata: '0',
  inputPosition: 'top',
  loading: 'lazy',
  mapping: 'pathname',
  reactionsEnabled: '1',
  repo: '7Wdev/Ade-Says',
  repoId: 'R_kgDOSEZEsw',
  strict: '1',
  theme: 'catppuccin_mocha',
};

interface ArticleDiscussionProps {
  readonly lang: ArticleLang;
  readonly postId: string;
}

/** Giscus comments, loaded when the reader comes near them. */
function ArticleDiscussion({ lang, postId }: ArticleDiscussionProps) {
  const headingId = useId();
  const embedRef = useRef<HTMLDivElement>(null);
  const [isNear, setIsNear] = useState(false);
  const labels = ARTICLE_LABELS[lang].discussion;

  useEffect(() => {
    const embed = embedRef.current;
    if (!embed || isNear) return;

    return whenNear(embed, () => setIsNear(true), { rootMargin: ROOT_MARGIN });
  }, [isNear]);

  useEffect(() => {
    const embed = embedRef.current;
    if (!embed || !isNear) return;

    const script = document.createElement('script');
    script.src = 'https://giscus.app/client.js';
    script.async = true;
    script.crossOrigin = 'anonymous';
    Object.assign(script.dataset, GISCUS_OPTIONS, { lang });
    embed.replaceChildren(script);
    return () => embed.replaceChildren();
  }, [isNear, lang, postId]);

  return (
    <section className="post-discussion-shell" aria-labelledby={headingId}>
      <m3e-divider className="post-discussion-divider" />
      <div className="post-discussion-header" dir={ARTICLE_LANGUAGES[lang].dir}>
        <h2 className="post-discussion-title" id={headingId}>{labels.title}</h2>
        <p className="post-discussion-note">{labels.note}</p>
      </div>
      <div className="giscus post-discussion-embed" data-post-id={postId} ref={embedRef} />
    </section>
  );
}

export default memo(ArticleDiscussion);
