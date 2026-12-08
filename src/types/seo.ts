export type StructuredData = Record<string, unknown>;

export interface SeoMetadata {
  article?: {
    author?: string;
    modifiedTime?: string;
    publishedTime?: string;
    section?: string;
    tags?: string[];
  };
  author?: string;
  canonicalPath: string;
  description: string;
  dir?: 'ltr' | 'rtl';
  image?: {
    alt?: string;
    url: string;
  };
  keywords?: string[];
  lang?: string;
  locale?: string;
  robots?: string;
  structuredData?: StructuredData | StructuredData[];
  title: string;
  type?: 'article' | 'website';
}
