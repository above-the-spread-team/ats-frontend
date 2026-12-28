"use client";

import { Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useNews } from "@/services/fastapi/news";
import type { NewsResponse } from "@/type/fastapi/news";
import { Skeleton } from "@/components/ui/skeleton";
import { Tag } from "@/components/common/tag";
import { RelativeTime } from "@/components/common/relative-time";
import HomeFailToLoad from "./home-fail-to-load";
import SectionHeading from "./section-heading";
import { articlePath } from "@/lib/article-url";
import { newsListTitle } from "@/lib/news-title";

export default function HomeNews() {
  const locale = useLocale();
  const lang = locale === "en" ? undefined : locale;
  // Expert picks have a section of their own, so the server leaves them out here
  const { data: newsData, isLoading, error } = useNews(
    1,
    16,
    undefined,
    undefined,
    lang,
    "expert_perspective",
  );
  // The carousel at the top of the page (same query as ScrollNews, one request)
  const { data: carouselData } = useNews(1, 5, undefined, undefined, lang);
  const t = useTranslations("home");
  const ta = useTranslations("articles");

  const getFirstTag = (news: NewsResponse) => {
    return news.tags && news.tags.length > 0 ? news.tags[0].name : ta("title");
  };

  if (isLoading) {
    return (
      <div className="w-full">
        <SectionHeading title={t("latestNews")} href="/news" />
        <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
          <div className="divide-y divide-border">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="p-3">
                <Skeleton className="h-4 w-20 mb-2" />
                <Skeleton className="h-5 w-full mb-2" />
                <Skeleton className="h-4 w-3/4" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full">
        <SectionHeading title={t("latestNews")} href="/news" />
        <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
          <HomeFailToLoad message={t("failedToLoadNews")} />
        </div>
      </div>
    );
  }

  // The five newest are already in the carousel; the list goes on from there instead of
  // repeating them.
  const inCarousel = new Set(carouselData?.items?.map((item) => item.id));
  const publishedNews = (newsData?.items ?? [])
    .filter((item) => item.is_published && !inCarousel.has(item.id))
    .slice(0, 8);

  return (
    <div className="w-full">
        <SectionHeading title={t("latestNews")} href="/news" />
      <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
        {publishedNews.length > 0 ? (
          <div className="divide-y divide-border">
            {publishedNews.map((article) => (
              <Link
                key={article.id}
                href={articlePath(article)}
                className="block px-3 py-2.5 hover:bg-muted/50 transition-colors group"
              >
                <div className="flex items-start ">
                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <Tag name={getFirstTag(article)} variant="small" />
                      <span className="text-xs text-muted-foreground">
                        <RelativeTime value={article.created_at} />
                      </span>
                    </div>
                    <h3 className="mb-0.5 line-clamp-2 text-sm font-semibold leading-snug text-foreground transition-colors group-hover:text-primary-font md:text-base">
                      {newsListTitle(article)}
                    </h3>

                    <p className="text-xs md:text-sm text-muted-foreground line-clamp-1">
                      {article.content_preview ?? ""}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="p-4 text-center">
            <p className="text-sm text-muted-foreground">{t("noNewsAvailable")}</p>
          </div>
        )}
      </div>
    </div>
  );
}
