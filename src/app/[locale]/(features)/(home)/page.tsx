import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { HydrationBoundary } from "@tanstack/react-query";
import { buildPageMetadata } from "@/lib/seo";
import { prefetchNewsLists } from "@/lib/prefetch-news";
import Fixtures from "./components/home-fixtures";
import FullPage from "@/components/common/full-page";
import { ScrollNews } from "./components/scroll-news";
import HomeRanking from "./components/home-ranking";
import HomeNews from "./components/home-news";
import HomeDiscuss from "./components/home-discuss";
// import Promotion from "./components/promotion";
import VoteResult from "./components/vote-result";
import Leaderboard from "./components/leaderboard";
import HomeExpert from "./components/home-expert";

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

  // Same arguments as ScrollNews, HomeExpert and HomeNews, so their article links are
  // server-rendered instead of appearing only after the client fetch.
  const lang = locale === "en" ? undefined : locale;
  const dehydratedState = await prefetchNewsLists([
    { pageSize: 5, lang },
    { pageSize: 4, lang, articleType: "expert_perspective" },
    { pageSize: 16, lang },
  ]);

  return (
    <HydrationBoundary state={dehydratedState}>
      {/* Keep the sr-only h1 outside FullPage: as the first child of its space-y
          container it would push <Fixtures /> down with a top margin. */}
      <h1 className="sr-only">{t("homeTitle")}</h1>
      <FullPage minusHeight={40} className="space-y-4 md:space-y-8 pb-10">
        <Fixtures />
        <div className="container mx-auto px-4   max-w-6xl space-y-6 lg:space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 lg:gap-8">
            <div className="lg:col-span-3  -mx-[16px] md:mx-0 flex items-center justify-center">
              <ScrollNews />
            </div>
            <div className="lg:col-span-2 ">
              <HomeRanking />
            </div>
          </div>
          {/* <div className="max-w-4xl mx-auto">
          <Promotion />
        </div> */}
          <div className="max-w-4xl mx-auto">
            <Leaderboard />
          </div>
          <div className="max-w-4xl mx-auto">
            <VoteResult />
          </div>
          <div className="max-w-4xl mx-auto">
            <HomeExpert />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 lg:gap-8">
            <div className="md:col-span-2">
              <HomeNews />
            </div>
            <div className="md:col-span-2">
              <HomeDiscuss />
            </div>
          </div>
        </div>
      </FullPage>
    </HydrationBoundary>
  );
}
