// TEMPORARY platform check — remove once the article route has been switched.
// Same article page as /articles/[new-id], but statically cached (ISR). The first attempt to
// ship this configuration on the real route answered 500 on Vercel while every local run
// (including minimal mode) was fine, so it is verified here, on a route nobody links to.
import type { Metadata } from "next";
import ArticlePage, {
  generateMetadata as generateArticleMetadata,
} from "../../articles/[new-id]/_impl/article-page";

export const revalidate = 60;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata(
  props: Parameters<typeof generateArticleMetadata>[0],
): Promise<Metadata> {
  return {
    ...(await generateArticleMetadata(props)),
    robots: { index: false, follow: false },
  };
}

export default ArticlePage;
