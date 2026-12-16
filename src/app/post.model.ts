export interface PostAttributes {
  title: string;
  slug: string;
  description: string;
  coverImage?: string;
  coverImageWidth?: number;
  coverImageHeight?: number;
  publishedAt: string;
  tags: string[];
  draft?: boolean;
}
