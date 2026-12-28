"use client";

import Image from "next/image";
import { ChevronRight, UserRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { RelativeTime } from "@/components/common/relative-time";
import { useNews } from "@/services/fastapi/news";
import { articlePath } from "@/lib/article-url";
import { HOME_EXPERT_COUNT } from "@/lib/news-query";
import { shortTeamName } from "@/lib/team-name";
import type { NewsResponse } from "@/type/fastapi/news";
import HomeFailToLoad from "./home-fail-to-load";

function Pick({ article }: { article: NewsResponse }) {
  const at = useTranslations("articles");
  const dt = useTranslations("discuss");
  const {
    home_team_logo: homeLogo,
    away_team_logo: awayLogo,
    home_team_name: home,
    away_team_name: away,
  } = article;

  return (
    <Link
      href={articlePath(article)}
      className="group flex flex-col gap-3 border-t-2 border-white/25 pt-4"
    >
      <span className="flex items-center gap-2 text-sm text-white/75">
        {[homeLogo, awayLogo].map(
          (logo, index) =>
            logo && (
              <Image
                key={index}
                src={logo}
                alt=""
                width={28}
                height={28}
                className="crest-on-dark h-7 w-7 flex-shrink-0 object-contain"
              />
            ),
        )}
        {home && away && (
          <span className="ml-1 min-w-0 truncate">
            {shortTeamName(home)} {dt("vs")} {shortTeamName(away)}
          </span>
        )}
      </span>
      <h3 className="line-clamp-3 text-lg font-semibold leading-snug text-white group-hover:underline md:text-xl md:leading-snug">
        {article.title}
      </h3>
      {article.content_preview && (
        <p className="line-clamp-2 text-sm leading-relaxed text-white/75">
          {article.content_preview}
        </p>
      )}
      <span className="mt-auto flex items-center gap-2 text-xs text-white/75">
        <span className="relative flex h-7 w-7 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/15 text-white">
          {article.expert_avatar_url ? (
            <Image
              src={article.expert_avatar_url}
              alt=""
              fill
              className="object-cover"
              sizes="28px"
              unoptimized
            />
          ) : (
            <UserRound aria-hidden className="h-4 w-4" />
          )}
        </span>
        <span className="font-semibold text-white">
          {article.expert_name || at("badges.expert")}
        </span>
        <span aria-hidden>·</span>
        <RelativeTime value={article.created_at} />
      </span>
    </Link>
  );
}

/** Expert picks, on a navy band that splits the page. */
export default function HomeExpert() {
  const t = useTranslations("home");
  const locale = useLocale();
  const lang = locale === "en" ? undefined : locale;
  // Same arguments as the prefetch in page.tsx
  const { data, isLoading, error, refetch } = useNews(
    1,
    HOME_EXPERT_COUNT,
    undefined,
    "expert_perspective",
    lang,
  );
  const picks = data?.items?.filter((item) => item.is_published) ?? [];

  if (!isLoading && !error && picks.length === 0) return null;

  return (
    <section className="bg-primary py-9 text-white md:py-12">
      <div className="mx-auto max-w-6xl px-4">
        <div className="mb-6 flex items-end justify-between gap-3">
          <h2 className="text-2xl font-bold leading-tight tracking-tight md:text-3xl">
            {t("ourPicks")}
          </h2>
          <Link
            href="/our-picks"
            aria-label={`${t("ourPicks")}: ${t("seeAll")}`}
            className="-my-2 inline-flex flex-shrink-0 items-center gap-0.5 py-2 text-sm font-semibold text-white hover:underline"
          >
            {t("seeAll")}
            <ChevronRight aria-hidden className="h-4 w-4" />
          </Link>
        </div>
        {error && !data ? (
          <div className="rounded-2xl bg-card text-foreground">
            <HomeFailToLoad
              message={t("failedToLoadExpert")}
              onRetry={() => refetch()}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            {isLoading
              ? Array.from({ length: HOME_EXPERT_COUNT }).map((_, index) => (
                  <div key={index} className="space-y-3 border-t-2 border-white/25 pt-4">
                    <Skeleton className="h-7 w-2/3 bg-white/15" />
                    <Skeleton className="h-14 w-full bg-white/15" />
                    <Skeleton className="h-7 w-1/2 bg-white/15" />
                  </div>
                ))
              : picks.map((article) => <Pick key={article.id} article={article} />)}
          </div>
        )}
      </div>
    </section>
  );
}
