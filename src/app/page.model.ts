export interface PageAttributes {
  title: string;
  slug: string;
  /** explicit menu order — lower first, unordered pages last (alphabetical) */
  order?: number;
  description?: string;
}
