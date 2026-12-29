import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { HydrationBoundary } from "@tanstack/react-query";
import { buildPageMetadata } from "@/lib/seo";
import { prefetchNewsLists } from "@/lib/prefetch-news";
import {
  HOME_EXPERT_COUNT,
  HOME_LEAD_POOL,
  HOME_PREVIEW_POOL,
} from "@/lib/news-query";
import Fixtures from "./components/home-fixtures";
import HomeLead from "./components/home-lead";
import HomeExpert from "./components/home-expert";
import HomeRanking from "./components/home-ranking";
import HomeNextMatches from "./components/home-next-matches";
import HomeDiscuss from "./components/home-discuss";
import Leaderboard from "./components/leaderboard";
import VoteResult from "./components/vote-result";

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata" });

  return buildPageMetadata({
    locale,
    path: "/",
    title: t("homeTitle"),
    description: t("homeDescription"),
  });
}

export default async function Home({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "metadata" });

  // Same arguments as HomeLead and HomeExpert, so their article links are server-rendered
  // instead of appearing only after the client fetch.
  const lang = locale === "en" ? undefined : locale;
  const dehydratedState = await prefetchNewsLists([
    { pageSize: HOME_LEAD_POOL, lang, articleType: "general" },
    { pageSize: HOME_PREVIEW_POOL, lang, articleType: "match_preview" },
    { pageSize: HOME_EXPERT_COUNT, lang, articleType: "expert_perspective" },
  ]);

  return (
    <HydrationBoundary state={dehydratedState}>
      <h1 className="sr-only">{t("homeTitle")}</h1>
      {/* White paper instead of the grey page behind cards: the sections are ruled, not boxed */}
      <div className="bg-white dark:bg-background">
        <Fixtures />
        <div className="mx-auto max-w-6xl px-4 pb-9 md:pb-12 md:pt-8">
          <HomeLead />
        </div>
        <HomeExpert />
        <div className="mx-auto max-w-6xl space-y-10 px-4 py-9 md:space-y-14 md:py-12">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-12">
            <HomeRanking />
            <HomeNextMatches />
            <div className="md:col-span-2 lg:col-span-1">
              <HomeDiscuss />
            </div>
          </div>
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-2 lg:gap-12">
            <Leaderboard />
            <VoteResult />
          </div>
        </div>
      </div>
    </HydrationBoundary>
  );
}
