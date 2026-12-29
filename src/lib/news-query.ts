import type { ArticleType } from "@/type/fastapi/news";

/** Page size of the article list pages; the server prefetch must request the same. */
export const NEWS_LIST_PAGE_SIZE = 15;

/** Home page: a day has six league reports; two more so the page is full while they come in. */
export const HOME_LEAD_POOL = 8;
/** All previews of a day, or the choice between leagues is not fair: the busiest day so far had 23. */
export const HOME_PREVIEW_POOL = 30;
export const HOME_EXPERT_COUNT = 3;

/**
 * Query key of the paginated news list. Shared by `useNews` and the server prefetch so a
 * dehydrated page 1 lands in exactly the cache entry the client hook reads.
 * `excludeArticleType` is appended only when set, so keys of older callers are unchanged.
 */
export function newsQueryKey(
  page: number,
  pageSize: number,
  tagIds?: number[],
  articleType?: ArticleType,
  lang?: string,
  excludeArticleType?: ArticleType
): readonly unknown[] {
  const key = ["news", page, pageSize, tagIds, articleType, lang];
  return excludeArticleType ? [...key, excludeArticleType] : key;
}
