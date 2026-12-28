"use client";

import Image from "next/image";
import { ChevronRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { RelativeTime } from "@/components/common/relative-time";
import { useNews } from "@/services/fastapi/news";
import { articlePath } from "@/lib/article-url";
import { getOptimizedNewsImage } from "@/lib/cloudinary";
import { pickFrontPage } from "@/lib/front-page";
import { newsListTitle } from "@/lib/news-title";
import { readerTags } from "@/lib/news-tags";
import { HOME_LEAD_POOL } from "@/lib/news-query";
import type { NewsResponse } from "@/type/fastapi/news";
import HomeFailToLoad from "./home-fail-to-load";

const SIDE_STORIES = 5;

function Byline({ news }: { news: NewsResponse }) {
  const league = readerTags(news.tags)[0]?.name;
  return (
    <p className="text-xs text-muted-foreground">
      {league && (
        <>
          <span className="font-semibold text-primary-font">{league}</span>
          <span aria-hidden> · </span>
        </>
      )}
      <RelativeTime value={news.created_at} />
    </p>
  );
}

function LeadSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)] lg:gap-10">
      <div className="space-y-3">
        <Skeleton className="-mx-4 aspect-[5/3] rounded-none md:mx-0 md:rounded-lg" />
        <Skeleton className="h-10 w-11/12" />
        <Skeleton className="h-5 w-3/4" />
      </div>
      <div className="space-y-6">
        {Array.from({ length: SIDE_STORIES }).map((_, index) => (
          <div key={index} className="flex items-center gap-4">
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-5 w-full" />
            </div>
            <Skeleton className="h-[72px] w-[108px] rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** The front page: one big story and the other leagues' reports beside it. */
export default function HomeLead() {
  const t = useTranslations("home");
  const locale = useLocale();
  const lang = locale === "en" ? undefined : locale;
  // Same arguments as the prefetch in page.tsx
  const { data, isLoading, error, refetch } = useNews(
    1,
    HOME_LEAD_POOL,
    undefined,
    "general",
    lang,
  );

  if (isLoading) return <LeadSkeleton />;
  if (error && !data) {
    return (
      <HomeFailToLoad
        message={t("failedToLoadNews")}
        onRetry={() => refetch()}
      />
    );
  }

  const front = pickFrontPage(
    (data?.items ?? []).filter((item) => item.is_published),
    SIDE_STORIES,
  );
  if (!front) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        {t("noNewsAvailable")}
      </p>
    );
  }
  const { lead, side } = front;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)] lg:gap-10">
      <article>
        <Link href={articlePath(lead)} className="group block">
          <div className="relative -mx-4 aspect-[5/3] overflow-hidden bg-muted md:mx-0 md:rounded-lg">
            {lead.image_url && (
              <Image
                src={getOptimizedNewsImage(lead.image_url, 1200)}
                alt=""
                fill
                className="object-cover"
                sizes="(max-width: 1024px) 100vw, 712px"
                // The largest thing above the fold
                priority
                unoptimized
              />
            )}
          </div>
          <h2 className="mt-4 text-balance text-2xl font-bold leading-tight tracking-tight text-foreground group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4 md:text-3xl md:leading-tight lg:text-4xl lg:leading-[1.15]">
            {newsListTitle(lead)}
          </h2>
        </Link>
        {lead.content_preview && (
          <p className="mb-3 mt-3 max-w-[60ch] text-base leading-relaxed text-muted-foreground md:text-lg md:leading-relaxed">
            {lead.content_preview}
          </p>
        )}
        <Byline news={lead} />
      </article>

      <div className="flex flex-col">
        <ul className="flex flex-1 flex-col divide-y divide-border">
          {side.map(({ news, repeatedPhoto }) => (
            <li key={news.id} className="flex flex-1 items-center py-3.5 first:pt-0">
              <Link
                href={articlePath(news)}
                className="group flex w-full items-center justify-between gap-4"
              >
                <div className="min-w-0 space-y-1">
                  <Byline news={news} />
                  <h3 className="line-clamp-3 text-base font-bold leading-snug tracking-tight text-foreground group-hover:underline md:text-[17px]">
                    {newsListTitle(news)}
                  </h3>
                </div>
                {news.image_url && !repeatedPhoto && (
                  <span className="relative block h-[72px] w-[108px] flex-shrink-0 overflow-hidden rounded-lg bg-muted">
                    <Image
                      src={getOptimizedNewsImage(news.image_url, 320)}
                      alt=""
                      fill
                      className="object-cover"
                      sizes="108px"
                      unoptimized
                    />
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
        <Link
          href="/news"
          className="mt-1 inline-flex min-h-10 items-center gap-0.5 self-start text-sm font-semibold text-primary-font hover:underline"
        >
          {t("moreNews")}
          <ChevronRight aria-hidden className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
