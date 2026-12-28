"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "@/components/ui/carousel";
import { Skeleton } from "@/components/ui/skeleton";
import HomeFailToLoad from "./home-fail-to-load";
import { useNews, resolveArticleType } from "@/services/fastapi/news";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { newsListTitle } from "@/lib/news-title";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import PreviewImage from "@/app/[locale]/(features)/articles/components/preview-image";
import { getOptimizedNewsImage } from "@/lib/cloudinary";
import type { NewsResponse } from "@/type/fastapi/news";
import { Tag } from "@/components/common/tag";
import { articlePath } from "@/lib/article-url";
import { RelativeTime } from "@/components/common/relative-time";

export function ScrollNews() {
  const t = useTranslations("home");
  const ta = useTranslations("articles");
  const tg = useTranslations("games");
  const tc = useTranslations("common");
  const locale = useLocale();
  const lang = locale === "en" ? undefined : locale;
  const [api, setApi] = useState<CarouselApi>();
  const [current, setCurrent] = useState(0);
  const { data: newsData, isLoading, error } = useNews(1, 5, undefined, undefined, lang);

  useEffect(() => {
    if (!api || !newsData?.items?.length) {
      return;
    }

    setCurrent(api.selectedScrollSnap());

    const onSelect = () => {
      setCurrent(api.selectedScrollSnap());
    };

    api.on("select", onSelect);

    // No auto-advance: it moved the headline away while it was being read, and moving content
    // needs a pause control anyway (WCAG 2.2.2). Swipe, arrows and dots do the same job.
    return () => {
      api.off("select", onSelect);
    };
  }, [api, newsData]);

  if (isLoading) {
    return (
      <div className="relative w-full">
        <div className="w-full">
          <Card className="rounded-none md:rounded-2xl overflow-hidden">
            <CardContent className="p-0 relative aspect-[4/3] overflow-hidden">
              {/* Main image area */}
              <Skeleton className="absolute inset-0 w-full h-full rounded-none" />
              {/* Tag badge */}
              <div className="absolute top-2 left-4 z-20">
                <Skeleton className="h-6 w-16 rounded-full" />
              </div>
              {/* Bottom overlay */}
              <div className="absolute inset-x-0 bottom-0 p-6 space-y-2">
                <Skeleton className="h-5 w-4/5 rounded" />
                <Skeleton className="h-5 w-3/5 rounded" />
                <div className="flex items-center gap-2 mt-2">
                  <Skeleton className="h-3 w-20 rounded" />
                  <Skeleton className="h-3 w-3 rounded-full" />
                  <Skeleton className="h-3 w-24 rounded" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
        {/* Dots skeleton */}
        <div className="flex justify-center gap-2 mt-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton
              key={i}
              className={`h-2 rounded-full ${i === 0 ? "w-8" : "w-2"}`}
            />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="relative w-full">
        <Card className="rounded-none md:rounded-2xl overflow-hidden">
          <CardContent className="p-0 relative aspect-[4/3] overflow-hidden bg-muted/40">
            <div className="absolute inset-0 bg-gradient-to-br from-muted/60 via-muted/30 to-muted/60" />
            <div className="absolute inset-0 flex items-center justify-center">
              <HomeFailToLoad message={t("failedToLoadNews")} />
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const newsItems = newsData?.items || [];

  const hasTeamLogos = (news: NewsResponse) =>
    !!(news.home_team_logo && news.away_team_logo);

  // Get first tag name for match preview
  const getFirstTag = (news: NewsResponse) => {
    return news.tags && news.tags.length > 0 ? news.tags[0].name : ta("title");
  };

  if (newsItems.length === 0) {
    return (
      <div className="relative w-full ">
        <Card className="rounded-none">
          <CardContent className="flex aspect-[4/3] items-center justify-center p-6">
            <span className="text-muted-foreground">
              {t("noNewsAvailable")}
            </span>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="relative w-full ">
      <Carousel
        setApi={setApi}
        opts={{
          align: "start",
          loop: false,
        }}
        className="w-full"
      >
        <CarouselContent>
          {newsItems.map((news, index) => (
            <CarouselItem key={news.id}>
              <div className="w-full">
                <Link href={articlePath(news)}>
                  <Card className="rounded-none md:rounded-2xl border-x-0 md:border-x overflow-hidden">
                    <CardContent className="p-0  relative aspect-[4/3] overflow-hidden">
                      {hasTeamLogos(news) ? (
                        <PreviewImage
                          homeTeamLogo={news.home_team_logo}
                          awayTeamLogo={news.away_team_logo}
                          variant="carousel"
                          tagName={getFirstTag(news)}
                        />
                      ) : news.image_url ? (
                        <Image
                          src={getOptimizedNewsImage(news.image_url, 1200)}
                          alt=""
                          fill
                          className="object-cover"
                          sizes="(max-width: 1024px) 100vw, 672px"
                          // The first slide is the largest thing above the fold
                          priority={index === 0}
                        />
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src="https://images.unsplash.com/photo-1430232324554-8f4aebd06683?w=800&q=70&auto=format&fit=crop"
                          alt={tg("detail.stadiumAlt")}
                          className="w-full h-full object-cover "
                        />
                      )}
                      {/* Tag badge */}
                      <div className="absolute top-3 left-4 z-20">
                        <Tag name={getFirstTag(news)} variant="medium" />
                      </div>
                      {/* Expert picks carry team logos too — they used to be labelled "Preview" */}
                      {resolveArticleType(news) !== "general" && (
                        <div className="absolute top-3 right-4 z-20">
                          <span
                            className={cn(
                              "rounded-full px-2 py-1 text-xs font-bold",
                              resolveArticleType(news) === "match_preview"
                                ? "bg-primary text-white"
                                : "bg-amber-400 text-amber-950",
                            )}
                          >
                            {resolveArticleType(news) === "match_preview"
                              ? ta("badges.preview")
                              : ta("badges.expert")}
                          </span>
                        </div>
                      )}
                      {/* Overlay with title */}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent p-4 pt-16 md:p-6 md:pt-20">
                        <h3 className="text-white text-xl md:text-2xl font-bold leading-snug line-clamp-3">
                          {newsListTitle(news)}
                        </h3>
                        <div className="flex items-center gap-2 mt-2 text-white/80 text-sm">
                          {news.author && <span>{news.author.username}</span>}
                          {news.author && <span>•</span>}
                          {/* Browser-side: this strip is prerendered, and a date formatted on
                              the server (UTC) can be a day off from the reader's — which also
                              broke hydration of the whole home page */}
                          <RelativeTime value={news.created_at} />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>
      {/* Previous / dots / next. The dots are small; the buttons around them are not. */}
      <div className="mt-1 flex items-center justify-center">
        <button
          type="button"
          onClick={() => api?.scrollPrev()}
          disabled={current === 0}
          aria-label={tc("previousSlide")}
          className="flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground disabled:opacity-30"
        >
          <ChevronLeft aria-hidden className="h-5 w-5" />
        </button>
        {newsItems.map((news, index) => (
          <button
            key={news.id}
            type="button"
            onClick={() => api?.scrollTo(index)}
            aria-label={t("goToSlide", { title: newsListTitle(news) })}
            aria-current={current === index ? "true" : undefined}
            className="group flex h-10 items-center px-1"
          >
            <span
              className={cn(
                "block h-2 rounded-full transition-all duration-300",
                current === index
                  ? "w-8 bg-primary-font"
                  : "w-2 bg-muted-foreground/40 group-hover:bg-muted-foreground/70",
              )}
            />
          </button>
        ))}
        <button
          type="button"
          onClick={() => api?.scrollNext()}
          disabled={current === newsItems.length - 1}
          aria-label={tc("nextSlide")}
          className="flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground disabled:opacity-30"
        >
          <ChevronRight aria-hidden className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
