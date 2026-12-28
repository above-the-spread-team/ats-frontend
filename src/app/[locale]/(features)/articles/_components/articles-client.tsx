"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useNews, resolveArticleType } from "@/services/fastapi/news";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import type { ArticleType } from "@/type/fastapi/news";
import {
  ArticleListView,
  ArticleGridSkeleton,
} from "../components/article-list-view";
import NewsFilter from "../components/news-filter";
import FullPage from "@/components/common/full-page";
import { NEWS_LIST_PAGE_SIZE } from "@/lib/news-query";
import { idListCodec, pageCodec, useUrlState } from "@/hooks/use-url-state";

enum TabKey {
  NEWS = "news",
  EXPERT_PERSPECTIVES = "expert_perspectives",
}

const parseTabParam = (tab: string | null): TabKey =>
  tab === "expert" ? TabKey.EXPERT_PERSPECTIVES : TabKey.NEWS;

const getTabParam = (tab: TabKey): string =>
  tab === TabKey.EXPERT_PERSPECTIVES ? "expert" : "news";

/**
 * The phone's "Articles" tab: /news and /our-picks behind one switch. Tab, page and filters
 * all live in the URL, so Back from an article returns to the same place in the list.
 */
function NewsContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const locale = useLocale();
  const t = useTranslations("articles");
  const activeTab = parseTabParam(searchParams.get("tab"));
  const isNewsTab = activeTab === TabKey.NEWS;
  const [selectedTagIds, setSelectedTagIds] = useUrlState("tags", idListCodec);
  const [page, setPage] = useUrlState("page", pageCodec);

  const sortedTagIds =
    selectedTagIds.length > 0
      ? [...selectedTagIds].sort((a, b) => a - b)
      : undefined;

  // News tab = everything except expert perspectives (same query as /news, so the two
  // pages share a cache entry and page counts are right)
  const articleType: ArticleType | undefined = isNewsTab
    ? undefined
    : "expert_perspective";
  const excludedArticleType: ArticleType | undefined = isNewsTab
    ? "expert_perspective"
    : undefined;

  const { data, isLoading, error, refetch } = useNews(
    page,
    NEWS_LIST_PAGE_SIZE,
    sortedTagIds,
    articleType,
    locale === "en" ? undefined : locale,
    excludedArticleType,
  );

  const handleTabChange = (value: string) => {
    // Page 4 of the news says nothing about the picks: a new tab starts at its first page.
    // The filter is kept — "Premier League" means the same in both lists.
    setPage(1);
    const params = new URLSearchParams(window.location.search);
    params.delete("page");
    params.set("tab", getTabParam(value as TabKey));
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  // The type check is a no-op while the backend honours exclude_article_type
  const articles = (data?.items ?? []).filter(
    (item) =>
      item.is_published &&
      (!isNewsTab || resolveArticleType(item) !== "expert_perspective"),
  );
  const filtered = selectedTagIds.length > 0;

  return (
    <FullPage>
      <div className="container mx-auto max-w-5xl space-y-4 px-4 py-4 mb-8">
        <Tabs
          value={activeTab}
          onValueChange={handleTabChange}
          className="w-full"
        >
          <TabsList className="mb-4 grid h-11 w-full grid-cols-2 gap-1 bg-primary/10 px-1 dark:bg-muted">
            {[
              { key: TabKey.NEWS, label: t("tabs.news") },
              {
                key: TabKey.EXPERT_PERSPECTIVES,
                label: t("tabs.expertPerspectives"),
              },
            ].map((tab) => (
              <TabsTrigger
                key={tab.key}
                value={tab.key}
                className="h-9 w-full data-[state=active]:bg-primary-solid data-[state=active]:text-white data-[state=inactive]:text-muted-foreground"
              >
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>

          <NewsFilter
            selectedTagIds={selectedTagIds}
            onTagIdsChange={(ids) => {
              setSelectedTagIds(ids);
              // A new filter starts at its first page
              setPage(1);
            }}
          />

          <TabsContent value={activeTab} className="mt-4">
            <ArticleListView
              articles={articles}
              data={data}
              page={page}
              onPageChange={setPage}
              linkQuery={{
                tab: getTabParam(activeTab),
                ...(filtered ? { tags: selectedTagIds.join(",") } : {}),
              }}
              isLoading={isLoading}
              error={error}
              emptyMessage={filtered ? t("empty.filtered") : t("empty.general")}
              emptyHelpText={
                filtered ? t("empty.tryAdjusting") : t("empty.checkBack")
              }
              errorLabel={t("loadError")}
              onRetry={() => refetch()}
            />
          </TabsContent>
        </Tabs>
      </div>
    </FullPage>
  );
}

export default function ArticlesClient() {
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
      <NewsContent />
    </Suspense>
  );
}
