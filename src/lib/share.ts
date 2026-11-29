/**
 * Sharing a link.
 *
 * Phones and tablets get the system share sheet (Messages, LINE, WhatsApp, AirDrop… — whatever
 * the reader actually uses, which no fixed row of brand buttons can match). Everything else
 * gets the link on the clipboard: on a desktop that is what "share" means in practice.
 */

export type ShareOutcome = "shared" | "copied" | "cancelled" | "failed";

/** Absolute URL of an in-app path (already carrying its locale prefix). */
export function absoluteUrl(path: string): string {
  return new URL(path, window.location.origin).toString();
}

/** The page being read, without the query string (no tracking or tab parameters in shared links). */
export function currentPageUrl(): string {
  return window.location.origin + window.location.pathname;
}

function hasTouchShareSheet(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches
  );
}

export async function shareLink({
  url,
  title,
}: {
  url: string;
  title?: string;
}): Promise<ShareOutcome> {
  if (hasTouchShareSheet()) {
    try {
      await navigator.share({ url, title });
      return "shared";
    } catch (error) {
      // The reader closed the sheet: that is an answer, not a failure
      if (error instanceof DOMException && error.name === "AbortError") {
        return "cancelled";
      }
      // Anything else (permission, unsupported payload): fall back to copying
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch {
    return "failed";
  }
}
