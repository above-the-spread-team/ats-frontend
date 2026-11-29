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
import { useNews } from "@/services/fastapi/news";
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

    const interval = setInterval(() => {
      if (api.canScrollNext()) {
        api.scrollNext();
      } else {
        // If at the end, scroll back to the beginning
        api.scrollTo(0);
      }
    }, 5000); // Auto-scroll every 3 seconds

    return () => {
      clearInterval(interval);
      api.off("select", onSelect);
    };
  }, [api, newsData]);

  if (isLoading) {
    return (
      <div className="relative w-full">
        <div className="p-1 w-full">
          <Card className="rounded-none overflow-hidden">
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
        <Card className="rounded-none overflow-hidden">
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

  // Check if news is a match preview (has team logos)
  const isMatchPreview = (news: NewsResponse) => {
    return !!(news.home_team_logo && news.away_team_logo);
  };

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
          {newsItems.map((news) => (
            <CarouselItem key={news.id}>
              <div className="p-1 w-full">
                <Link href={articlePath(news)}>
                  <Card className="rounded-none overflow-hidden cursor-pointer hover:opacity-95 transition-opacity">
                    <CardContent className="p-0  relative aspect-[4/3] overflow-hidden">
                      {isMatchPreview(news) ? (
                        <PreviewImage
                          homeTeamLogo={news.home_team_logo}
                          awayTeamLogo={news.away_team_logo}
                          variant="carousel"
                          tagName={getFirstTag(news)}
                        />
                      ) : news.image_url ? (
                        <div className="w-full h-full bg-black flex items-center justify-center">
                          <Image
                            src={getOptimizedNewsImage(news.image_url, 800)}
                            alt={news.title}
                            fill
                            className="object-contain"
                            sizes="(max-width: 768px) 100vw, 672px"
                            loading="lazy"
                          />
                        </div>
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src="https://images.unsplash.com/photo-1430232324554-8f4aebd06683?w=800&q=70&auto=format&fit=crop"
                          alt={tg("detail.stadiumAlt")}
                          className="w-full h-full object-cover "
                        />
                      )}
                      {/* Tag badge */}
                      <div className="absolute top-2 left-4 z-20 rounded-full">
                        <Tag name={getFirstTag(news)} variant="medium" />
                      </div>
                      {/* Preview badge for match previews */}
                      {isMatchPreview(news) && (
                        <div className="absolute top-2 right-4 z-20">
                          <span className="bg-primary text-white text-xs font-bold px-2 py-1 rounded-full">
                            {ta("badges.preview")}
                          </span>
                        </div>
                      )}
                      {/* Overlay with title */}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/50 to-transparent p-6">
                        <h3 className="text-white text-xl font-semibold line-clamp-2">
                          {news.title}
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
      {/* Dots indicator */}
      <div className="flex justify-center gap-2 mt-4">
        {newsItems.map((news, index) => (
          <button
            key={news.id}
            onClick={() => api?.scrollTo(index)}
            className={`transition-all duration-300 rounded-full ${
              current === index
                ? "w-8 h-2 bg-muted-foreground/60"
                : "w-2 h-2 bg-muted-foreground/30 hover:bg-muted-foreground/50"
            }`}
            aria-label={t("goToSlide", { title: news.title })}
          />
        ))}
      </div>
    </div>
  );
}
