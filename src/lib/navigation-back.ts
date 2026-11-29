/**
 * "Back" that always goes somewhere.
 *
 * `router.back()` does nothing when the page is the first entry of the tab — exactly the
 * case for visitors arriving from a search result or a shared link, who then face a dead
 * Back button. Those visitors go to `fallbackHref` (the parent listing) instead.
 */
export function goBackOr(
  router: { back: () => void; push: (href: string) => void },
  fallbackHref: string,
): void {
  if (typeof window !== "undefined" && window.history.length > 1) {
    router.back();
  } else {
    router.push(fallbackHref);
  }
}
