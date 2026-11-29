// TEMPORARY platform check — remove once the article route has been switched.
// The new article page implementation rendered per request (no static caching), to tell
// "the new page code" apart from "static caching of it" on Vercel.
import type { Metadata } from "next";
import ArticlePage, {
  generateMetadata as generateArticleMetadata,
} from "../../articles/[new-id]/_impl/article-page";

export async function generateMetadata(
  props: Parameters<typeof generateArticleMetadata>[0],
): Promise<Metadata> {
  return {
    ...(await generateArticleMetadata(props)),
    robots: { index: false, follow: false },
  };
}

export default ArticlePage;
