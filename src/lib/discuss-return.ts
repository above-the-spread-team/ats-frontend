/**
 * Where "Back to discussion" goes: the list the reader came from, with its page and filters.
 * It used to be a plain `/discuss` — page 1, no filters, and the general feed even for
 * someone who had opened the post inside a group. sessionStorage = per tab.
 */
const FEED_KEY = "ats:discuss-feed";
const LIST_KEY = "ats:discuss-list";

/** Called by every post list with its current app path (query included). */
export function rememberDiscussList(path: string, isFeed: boolean): void {
  try {
    sessionStorage.setItem(LIST_KEY, path);
    if (isFeed) sessionStorage.setItem(FEED_KEY, path);
  } catch {
    // Storage unavailable (private mode): the link falls back to /discuss
  }
}

function read(key: string): string | null {
  try {
    const value = sessionStorage.getItem(key);
    return value?.startsWith("/discuss") ? value : null;
  } catch {
    return null;
  }
}

export function discussReturnPath(currentPath: string): string {
  const postId = currentPath.match(/^\/discuss\/(\d+)\/?$/)?.[1];
  // From a post: back to its list, scrolled to the post. From a group or match thread (a list
  // itself): up to the feed.
  if (postId) return `${read(LIST_KEY) ?? "/discuss"}#post-${postId}`;
  return read(FEED_KEY) ?? "/discuss";
}
