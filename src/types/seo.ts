export type StructuredData = Record<string, unknown>;

export interface SeoMetadata {
  article?: {
    author: string;
    modifiedTime?: string;
    publishedTime?: string;
    section?: string;
    tags?: readonly string[];
  };
  author: string;
  canonicalPath: string;
  description: string;
  dir?: 'ltr' | 'rtl';
  image?: {
    alt: string;
    url: string;
  };
  keywords: readonly string[];
  lang: string;
  locale: string;
  robots?: string;
  structuredData?: readonly StructuredData[];
  title: string;
  type: 'article' | 'website';
}
