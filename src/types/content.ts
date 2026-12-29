import type { ReaderDocument } from './article-reader';

export type ArticleLang = 'en' | 'ar';

export interface PostMeta {
  id: string;
  title: string;
  titleAr?: string;
  author: string;
  date: string;
  excerpt: string;
  excerptAr?: string;
  audioEn?: string;
  audioAr?: string;
  transcriptEn?: string;
  transcriptAr?: string;
  pinned?: boolean;
  pinnedRank?: number;
  thumbnail?: string;
  thumbnailThemeColor?: string;
  tags?: string[];
}

export interface PostPage {
  id: string;
  content: string;
  label: string;
  labelAr?: string;
}

export interface PostRecord {
  meta: PostMeta;
  /** All pages joined, for the search index. */
  content: string;
  pages: PostPage[];
}

export interface PostReaderPage extends Pick<PostPage, 'id' | 'label' | 'labelAr'> {
  en: ReaderDocument;
  ar?: ReaderDocument;
}

export interface PostReaderRecord {
  meta: PostMeta;
  pages: PostReaderPage[];
}

export type PostSummaryMeta = Omit<PostMeta, 'tags'> & {
  readonly tags?: readonly string[];
};

export interface PostSummary {
  readonly meta: PostSummaryMeta;
  readonly pageCount: number;
}
