import { memo, useCallback, useId, useRef } from 'react';
import type { ReaderBlock } from '@/types/article-reader';
import type { ArticleLang } from '@/types/content';
import { ARTICLE_LABELS } from '../article-labels';
import { BookmarkMarker } from '../bookmarks/BookmarkMarker';
import type { Bookmark } from '../bookmarks/useBookmark';
import { useBookmarkGestures } from '../bookmarks/useBookmarkGestures';
import { useBookmarkHighlight } from '../bookmarks/useBookmarkHighlight';
import { useScrollToBookmark } from '../bookmarks/useScrollToBookmark';
import { ArticleBlock } from './ArticleBlock';
import { DeferredBlock } from './DeferredBlock';
import { useReaderWidth } from './useReaderWidth';
import { useRenderedCount } from './useRenderedCount';

interface ArticleReaderProps {
  readonly blocks: readonly ReaderBlock[];
  readonly bookmark: Bookmark;
  readonly lang: ArticleLang;
}

function ArticleReader({ blocks, bookmark, lang }: ArticleReaderProps) {
  const { scrollRequest, toggle, wordIndex } = bookmark;
  const readerRef = useRef<HTMLDivElement>(null);
  const enteringWordRef = useRef<number | null>(null);
  const instructionsId = useId();
  const width = useReaderWidth(readerRef);
  const { count, firstCount } = useRenderedCount(blocks, width);
  // A jump needs every word in the DOM.
  const renderAll = scrollRequest > 0 && wordIndex !== null;

  const toggleWord = useCallback((index: number) => {
    enteringWordRef.current = index === wordIndex ? null : index;
    window.getSelection()?.removeAllRanges();
    toggle(index);
  }, [toggle, wordIndex]);
  const gestures = useBookmarkGestures(lang, toggleWord);
  useBookmarkHighlight(readerRef, wordIndex, enteringWordRef);
  useScrollToBookmark(readerRef, wordIndex, scrollRequest);

  return (
    <div aria-describedby={instructionsId} className="virtual-article" {...gestures} ref={readerRef} tabIndex={0}>
      <span id={instructionsId} className="sr-only">{ARTICLE_LABELS[lang].bookmarks.instructions}</span>
      <BookmarkMarker readerRef={readerRef} wordIndex={wordIndex} />
      {blocks.length === 1 ? <ArticleBlock nodes={blocks[0].nodes} /> : blocks.map((block, index) => (
        index < firstCount || block.isHeadingOnly ? (
          <div className="lazy-article-block" key={block.id}>
            <ArticleBlock nodes={block.nodes} />
          </div>
        ) : (
          <DeferredBlock
            estimatedHeight={block.heights[width]}
            key={block.id}
            renderNow={renderAll || index < count}
          >
            <ArticleBlock nodes={block.nodes} />
          </DeferredBlock>
        )
      ))}
    </div>
  );
}

export default memo(ArticleReader);
