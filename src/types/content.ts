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
  order: number;
  sourcePath: string;
}

export interface PostRecord {
  meta: PostMeta;
  content: string;
  pages: PostPage[];
}

/** The reader uses each page independently. The concatenated body serves full-text search. */
export type PostReaderRecord = Pick<PostRecord, 'meta' | 'pages'>;

export type PostSummaryMeta = Omit<PostMeta, 'tags'> & {
  readonly tags?: readonly string[];
};

export interface PostSummary {
  readonly isListenable: boolean;
  readonly meta: PostSummaryMeta;
  readonly pageCount: number;
}
