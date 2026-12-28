"use client";

import { Suspense } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useNews } from "@/services/fastapi/news";
import { ArticleListView, ArticleGridSkeleton } from "@/app/[locale]/(features)/articles/components/article-list-view";
import NewsFilter from "@/app/[locale]/(features)/articles/components/news-filter";
import FullPage from "@/components/common/full-page";
import { NEWS_LIST_PAGE_SIZE } from "@/lib/news-query";
import { idListCodec, pageCodec, useUrlState } from "@/hooks/use-url-state";

function OurPicksContent() {
  const locale = useLocale();
  const t = useTranslations("articles");
  // In the URL (?page=…&tags=…) so Back from an article returns to the same list
  const [selectedTagIds, setSelectedTagIds] = useUrlState("tags", idListCodec);
  const [page, setPage] = useUrlState("page", pageCodec);
  const pageSize = NEWS_LIST_PAGE_SIZE;

  const sortedTagIds =
    selectedTagIds.length > 0
      ? [...selectedTagIds].sort((a, b) => a - b)
      : undefined;

  const lang = locale === "en" ? undefined : locale;

  const { data, isLoading, error, refetch } = useNews(
    page,
    pageSize,
    sortedTagIds,
    "expert_perspective",
    lang,
  );

  const publishedNews = data?.items?.filter((item) => item.is_published) || [];

  return (
    <FullPage>
      <div className="container mx-auto max-w-5xl space-y-4 px-4 py-4 mb-8">
        <NewsFilter
          selectedTagIds={selectedTagIds}
          onTagIdsChange={(ids) => {
            setSelectedTagIds(ids);
            // A new filter starts at its first page
            setPage(1);
          }}
        />
        <ArticleListView
          articles={publishedNews}
          data={data}
          page={page}
          onPageChange={setPage}
          linkQuery={
            selectedTagIds.length > 0
              ? { tags: selectedTagIds.join(",") }
              : undefined
          }
          isLoading={isLoading}
          error={error}
          emptyMessage={t("empty.filtered")}
          emptyHelpText={t("empty.tryAdjusting")}
          errorLabel={t("loadError")}
          onRetry={() => refetch()}
        />
      </div>
    </FullPage>
  );
}

export default function OurPicksClient() {
  return (
    <Suspense
      fallback={
        <FullPage>
          <div className="container mx-auto max-w-5xl space-y-4 px-4 py-4 mb-8">
            <ArticleGridSkeleton />
          </div>
        </FullPage>
      }
    >
      <OurPicksContent />
    </Suspense>
  );
}
