"use client";

import Image from "next/image";
import { ChevronRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { LocalKickOffTime, RelativeTime } from "@/components/common/relative-time";
import { useNews } from "@/services/fastapi/news";
import { articlePath } from "@/lib/article-url";
import { getOptimizedNewsImage } from "@/lib/cloudinary";
import { pickFrontPage, type FrontPageStory } from "@/lib/front-page";
import { newsListTitle } from "@/lib/news-title";
import { readerTags } from "@/lib/news-tags";
import { HOME_LEAD_POOL, HOME_PREVIEW_POOL } from "@/lib/news-query";
import type { NewsResponse } from "@/type/fastapi/news";
import HomeFailToLoad from "./home-fail-to-load";

/** Rows in the skeleton */
const SIDE_STORIES = 5;

function Byline({ news, label }: { news: NewsResponse; label?: string }) {
  const league = readerTags(news.tags)[0]?.name;
  return (
    <p className="text-xs text-muted-foreground">
      {league && (
        <>
          <span className="font-semibold text-primary-font">{league}</span>
          <span aria-hidden> · </span>
        </>
      )}
      {label && (
        <>
          <span className="font-semibold text-foreground">{label}</span>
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
        <Skeleton className="h-8 w-11/12" />
        <Skeleton className="h-5 w-3/4" />
      </div>
      <div className="space-y-6">
        {Array.from({ length: SIDE_STORIES }).map((_, index) => (
          <div key={index} className="flex items-center gap-4">
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-5 w-full" />
            </div>
            <Skeleton className="h-16 w-24 rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** "crest 20:15 crest", as wide as the photos of the other rows. */
function KickOff({ news }: { news: NewsResponse }) {
  const at = useTranslations("articles");
  const crest = (logo: string | null) =>
    logo && (
      <Image
        src={logo}
        alt=""
        width={24}
        height={24}
        className="h-6 w-6 flex-shrink-0 object-contain"
      />
    );

  return (
    <span className="flex w-24 flex-shrink-0 items-center justify-between">
      {crest(news.home_team_logo)}
      {news.match_date && (
        <span className="text-xs tabular-nums text-muted-foreground">
          <span className="sr-only">{at("kickoff")} </span>
          <LocalKickOffTime value={news.match_date} />
        </span>
      )}
      {crest(news.away_team_logo)}
    </span>
  );
}

/**
 * One row beside the lead. A preview has two team names for a title and no photo, so its row is
 * lower than a report's: with three previews the list is still about as tall as the lead.
 */
function SideStory({ story }: { story: FrontPageStory }) {
  const at = useTranslations("articles");
  const { news, kind, repeatedPhoto } = story;
  const isPreview = kind === "preview";

  return (
    <Link
      href={articlePath(news)}
      className="group flex w-full items-center justify-between gap-4"
    >
      <div className="min-w-0 space-y-1">
        <Byline
          news={news}
          label={isPreview ? at("badges.preview") : undefined}
        />
        <h3 className="line-clamp-3 text-base font-bold leading-snug tracking-tight text-foreground group-hover:underline md:text-[17px]">
          {newsListTitle(news)}
        </h3>
      </div>
      {isPreview && <KickOff news={news} />}
      {!isPreview && news.image_url && !repeatedPhoto && (
        <span className="relative block h-16 w-24 flex-shrink-0 overflow-hidden rounded-lg bg-muted">
          <Image
            src={getOptimizedNewsImage(news.image_url, 320)}
            alt=""
            fill
            className="object-cover"
            sizes="96px"
            unoptimized
          />
        </span>
      )}
    </Link>
  );
}

/** The front page: one big story, with the other leagues' reports and the next previews beside it. */
export default function HomeLead() {
  const t = useTranslations("home");
  const locale = useLocale();
  const lang = locale === "en" ? undefined : locale;
  // Same arguments as the prefetch in page.tsx
  const { data, dataUpdatedAt, isLoading, error, refetch } = useNews(
    1,
    HOME_LEAD_POOL,
    undefined,
    "general",
    lang,
  );

  // If this one fails the reports are shown alone
  const previews = useNews(
    1,
    HOME_PREVIEW_POOL,
    undefined,
    "match_preview",
    lang,
  );

  if (isLoading || previews.isLoading) return <LeadSkeleton />;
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
    (previews.data?.items ?? []).filter((item) => item.is_published),
    // Not Date.now(): the server and the first client render must pick the same articles
    Math.max(dataUpdatedAt, previews.dataUpdatedAt),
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
          <h2 className="mt-4 text-2xl font-bold leading-tight tracking-tight text-foreground group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4 lg:text-[1.75rem] lg:leading-tight">
            {newsListTitle(lead)}
          </h2>
        </Link>
        {lead.content_preview && (
          <p className="mb-3 mt-2 max-w-[68ch] text-base leading-relaxed text-muted-foreground">
            {lead.content_preview}
          </p>
        )}
        <Byline news={lead} />
      </article>

      <div className="flex flex-col">
        <ul className="flex flex-1 flex-col divide-y divide-border">
          {side.map((story) => (
            <li
              key={story.news.id}
              className="flex flex-auto items-center py-3 first:pt-0"
            >
              <SideStory story={story} />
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
