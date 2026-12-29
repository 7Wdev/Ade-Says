import type { ArticleLang } from '@/types/content';
import { ARTICLE_LABELS } from '../article-labels';
import { NarrationLoading } from './NarrationLoading';
import type { NarrationPanelState } from './useNarrationPanel';

interface NarrationPanelProps {
  readonly articleKey: string;
  readonly lang: ArticleLang;
  readonly narration: NarrationPanelState;
}

export function NarrationPanel({ articleKey, lang, narration }: NarrationPanelProps) {
  const { changePlaying, close, isExpanded, Player, track } = narration;
  if (!track || !(Player || isExpanded)) return null;

  return (
    <section
      aria-hidden={!isExpanded}
      aria-label={ARTICLE_LABELS[lang].narration.region}
      lang={lang}
      className={`floating-audio-player ${isExpanded ? 'is-expanded' : 'is-collapsed'}`}
      inert={!isExpanded}
    >
      {Player ? (
        <Player
          isExpanded={isExpanded}
          key={articleKey}
          lang={lang}
          onClose={close}
          onPlayingChange={changePlaying}
          track={track}
        />
      ) : <NarrationLoading lang={lang} onClose={close} />}
    </section>
  );
}
