"use client";

import Image from "next/image";
import { Link, getPathname, usePathname } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import NoData from "@/components/common/no-data";
import type { NewsResponse } from "@/type/fastapi/news";

import { getOptimizedNewsImage } from "@/lib/cloudinary";
import { resolveArticleType } from "@/services/fastapi/news";
import PreviewImage from "./preview-image";
import ExpertPerspectiveImage from "./expert-perspective-image";
import { Tag } from "@/components/common/tag";
import { RelativeTime } from "@/components/common/relative-time";
import LoadError from "@/components/common/load-error";
import { articlePath } from "@/lib/article-url";
import { newsListTitle } from "@/lib/news-title";

function ArticleGrid({
  articles,
  data,
  page,
  onPageChange,
  linkQuery,
}: {
  articles: NewsResponse[];
  data: { total_pages: number } | undefined;
  page: number;
  /** Omit to render the grid only (server pages that paginate with real links) */
  onPageChange?: (p: number) => void;
  linkQuery?: Record<string, string>;
}) {
  const t = useTranslations("articles");
  const c = useTranslations("common");
  const tg = useTranslations("games");

  // Real addresses instead of "#", so a page can be opened in a new tab or copied. A plain
  // click still switches the page in place. nofollow: the server renders page 1 for every
  // ?page=, so these are no use to crawlers.
  const pathname = usePathname();
  const locale = useLocale();
  const pageHref = (p: number) => {
    const query = { ...linkQuery, ...(p > 1 ? { page: String(p) } : {}) };
    return getPathname({
      href: Object.keys(query).length > 0 ? { pathname, query } : pathname,
      locale,
    });
  };
  const goToPage = (e: React.MouseEvent, p: number) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (!onPageChange || !data || p < 1 || p > data.total_pages) return;
    onPageChange(p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const getFirstTag = (news: NewsResponse) => {
    return news.tags && news.tags.length > 0 ? news.tags[0].name : t("title");
  };

  const isMatchPreview = (news: NewsResponse) => {
    return resolveArticleType(news) === "match_preview";
  };

  const isExpertPerspective = (news: NewsResponse) => {
    return resolveArticleType(news) === "expert_perspective";
  };

  return (
    <>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {articles.map((article) => (
          <Link key={article.id} href={articlePath(article)}>
            <article className="h-full bg-card border border-border rounded-2xl overflow-hidden hover:shadow-md hover:border-primary-font/30 transition-all duration-200 cursor-pointer group">
              <div className="flex h-full flex-col">
                <div className="relative h-44 bg-muted">
                  {isMatchPreview(article) ? (
                    <PreviewImage
                      homeTeamLogo={article.home_team_logo}
                      awayTeamLogo={article.away_team_logo}
                      variant="grid"
                      tagName={getFirstTag(article)}
                    />
                  ) : isExpertPerspective(article) ? (
                    <ExpertPerspectiveImage
                      homeTeamLogo={article.home_team_logo}
                      awayTeamLogo={article.away_team_logo}
                      expertName={article.expert_name}
                      expertAvatarUrl={article.expert_avatar_url}
                      variant="grid"
                      tagName={getFirstTag(article)}
                    />
                  ) : article.image_url ? (
                    <Image
                      src={getOptimizedNewsImage(article.image_url, 700)}
                      alt={article.title}
                      width={400}
                      height={400}
                      className="object-cover w-full h-full"
                    />
                  ) : (
                    <Image
                      src="https://images.unsplash.com/photo-1430232324554-8f4aebd06683?w=800&q=70&auto=format&fit=crop"
                      alt={tg("detail.stadiumAlt")}
                      width={400}
                      height={400}
                      className="object-cover w-full h-full"
                    />
                  )}
                  <div className="absolute top-2 left-2">
                    <Tag name={getFirstTag(article)} variant="medium" />
                  </div>
                  {isMatchPreview(article) && (
                    <div className="absolute top-2 right-2">
                      <span className="bg-primary text-white text-xs font-bold px-2 py-0.5 rounded-full">
                        {t("badges.preview")}
                      </span>
                    </div>
                  )}
                  {isExpertPerspective(article) && (
                    <div className="absolute top-2 right-2">
                      <span className="bg-amber-400 text-amber-950 text-xs font-bold px-2 py-0.5 rounded-full">
                        {t("badges.expert")}
                      </span>
                    </div>
                  )}
                </div>
                <div className="p-3 md:p-4 flex-1 min-w-0 flex flex-col">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-2">
                    {article.author && (
                      <>
                        <span className="font-semibold truncate max-w-[120px] md:max-w-none">
                          {article.author.username}
                        </span>
                        <span className="flex-shrink-0">•</span>
                      </>
                    )}
                    {/* Relative to "now" and the viewer's timezone, so server and browser text can differ */}
                    <span className="flex-shrink-0" suppressHydrationWarning>
                      <RelativeTime value={article.created_at} />
                    </span>
                  </div>

                  <h3 className="font-bold text-base leading-snug mb-1.5 md:mb-2 line-clamp-3 group-hover:text-primary-font transition-colors">
                    {newsListTitle(article)}
                  </h3>

                  <p className="text-sm text-muted-foreground mb-3 line-clamp-3">
                    {article.content_preview ?? ""}
                  </p>

                  {/* "No comments yet" on every card says nothing — show a count once there is one */}
                  <div className="mt-auto flex items-center justify-between text-xs">
                    <div className="text-muted-foreground">
                      {article.comment_count > 0 &&
                        t("comments.commentsCount", { count: article.comment_count })}
                    </div>
                    <span className="text-primary-font font-semibold hover:underline">
                      {c("readMore")}
                    </span>
                  </div>
                </div>
              </div>
            </article>
          </Link>
        ))}
      </div>
      {onPageChange && data && data.total_pages > 1 && (
        <div className="flex justify-center pt-2">
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  aria-label={c("previousPage")}
                  rel="nofollow"
                  href={pageHref(Math.max(page - 1, 1))}
                  aria-disabled={page === 1}
                  onClick={(e) => goToPage(e, page - 1)}
                  className={
                    page === 1
                      ? "pointer-events-none opacity-50"
                      : "cursor-pointer"
                  }
                />
              </PaginationItem>

              {(() => {
                const pages: (number | "ellipsis")[] = [];
                const totalPages = data.total_pages;

                if (totalPages > 0) {
                  pages.push(1);
                }

                if (page > 3) {
                  pages.push("ellipsis");
                }

                const start = Math.max(2, page - 1);
                const end = Math.min(totalPages - 1, page + 1);

                for (let i = start; i <= end; i++) {
                  if (i !== 1 && i !== totalPages) {
                    pages.push(i);
                  }
                }

                if (page < totalPages - 2) {
                  pages.push("ellipsis");
                }

                if (totalPages > 1) {
                  pages.push(totalPages);
                }

                const uniquePages: (number | "ellipsis")[] = [];
                let lastNum = 0;
                for (const p of pages) {
                  if (p === "ellipsis") {
                    if (
                      uniquePages.length === 0 ||
                      uniquePages[uniquePages.length - 1] !== "ellipsis"
                    ) {
                      uniquePages.push("ellipsis");
                    }
                  } else {
                    if (p > lastNum) {
                      uniquePages.push(p);
                      lastNum = p;
                    }
                  }
                }

                return uniquePages.map((p, idx) => {
                  if (p === "ellipsis") {
                    return (
                      <PaginationItem key={`ellipsis-${idx}`}>
                        <PaginationEllipsis />
                      </PaginationItem>
                    );
                  }
                  return (
                    <PaginationItem key={p}>
                      <PaginationLink
                        rel="nofollow"
                  href={pageHref(p)}
                        onClick={(e) => goToPage(e, p)}
                        isActive={p === page}
                        className="cursor-pointer"
                      >
                        {p}
                      </PaginationLink>
                    </PaginationItem>
                  );
                });
              })()}

              <PaginationItem>
                <PaginationNext
                  aria-label={c("nextPage")}
                  rel="nofollow"
                  href={pageHref(Math.min(page + 1, data.total_pages))}
                  aria-disabled={page === data.total_pages}
                  onClick={(e) => goToPage(e, page + 1)}
                  className={
                    page === data.total_pages
                      ? "pointer-events-none opacity-50"
                      : "cursor-pointer"
                  }
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      )}
    </>
  );
}

export function ArticleGridSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i}>
          <Skeleton className="h-40 w-full mb-4" />
          <Skeleton className="h-4 w-full mb-2" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      ))}
    </div>
  );
}

interface ArticleListViewProps {
  articles: NewsResponse[];
  data: { total_pages: number } | undefined;
  page: number;
  /** Omit to render the grid only (server pages that paginate with real links) */
  onPageChange?: (p: number) => void;
  /** Query parameters the page links must keep (active tab, filters) */
  linkQuery?: Record<string, string>;
  isLoading: boolean;
  error: unknown;
  emptyMessage: string;
  emptyHelpText: string;
  errorLabel?: string;
  /** Shows a retry button in the error state — pass the query's `refetch` */
  onRetry?: () => void;
  /** @deprecated No longer needed: dates read the active locale themselves */
  locale?: string;
}

export function ArticleListView({
  articles,
  data,
  page,
  onPageChange,
  linkQuery,
  isLoading,
  error,
  emptyMessage,
  emptyHelpText,
  errorLabel,
  onRetry,
}: ArticleListViewProps) {
  const t = useTranslations("articles");

  if (isLoading) {
    return <ArticleGridSkeleton />;
  }

  if (error) {
    // The shared error block: translated copy and a retry, instead of the raw (English)
    // message of whatever request failed
    return (
      <LoadError
        message={errorLabel ?? t("loadError")}
        onRetry={onRetry}
        className="min-h-[40vh]"
      />
    );
  }

  if (articles.length === 0) {
    return <NoData message={emptyMessage} helpText={emptyHelpText} />;
  }

  return (
    <ArticleGrid
      articles={articles}
      data={data}
      page={page}
      onPageChange={onPageChange}
      linkQuery={linkQuery}
    />
  );
}
