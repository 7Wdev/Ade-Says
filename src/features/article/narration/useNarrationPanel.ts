import { useCallback, useMemo, useState } from 'react';
import { showError } from '@/lib/client/snackbar';
import type { ArticleLang, PostMeta } from '@/types/content';
import type { NarrationTrack } from '@/types/narration';
import { ARTICLE_LABELS } from '../article-labels';
import type NarrationPlayer from './NarrationPlayer';

export type NarrationPanelState = ReturnType<typeof useNarrationPanel>;

function getTrack(meta: PostMeta, lang: ArticleLang): NarrationTrack | undefined {
  const [src, transcriptSrc] = lang === 'ar'
    ? [meta.audioAr, meta.transcriptAr]
    : [meta.audioEn, meta.transcriptEn];
  return src ? { src, transcriptSrc } : undefined;
}

/** Loads the player on first use. `onActive` runs when the panel opens or the audio starts. */
export function useNarrationPanel(meta: PostMeta, lang: ArticleLang, onActive: () => void) {
  const [Player, setPlayer] = useState<typeof NarrationPlayer | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const track = useMemo(() => getTrack(meta, lang), [lang, meta]);
  const isExpanded = isOpen && track !== undefined;
  if (isOpen && !track) setIsOpen(false);

  const close = useCallback(() => setIsOpen(false), []);
  const changePlaying = useCallback((playing: boolean) => {
    setIsPlaying(playing);
    if (playing) onActive();
  }, [onActive]);

  const open = async () => {
    setIsOpen(true);
    onActive();
    if (Player) return;
    try {
      const module = await import('./NarrationPlayer');
      setPlayer(() => module.default);
    } catch {
      setIsOpen(false);
      showError(ARTICLE_LABELS[lang].messages.narrationFailed);
    }
  };

  return {
    changePlaying,
    close,
    isExpanded,
    isMinimized: isPlaying && track !== undefined && !isExpanded,
    open,
    Player,
    track,
  };
}
