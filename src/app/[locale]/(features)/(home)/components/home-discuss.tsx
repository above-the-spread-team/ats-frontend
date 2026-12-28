"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { RelativeTime } from "@/components/common/relative-time";
import { mapPostResponse } from "@/app/[locale]/(features)/discuss/_components/post-card";
import { usePosts } from "@/services/fastapi/posts";
import HomeFailToLoad from "./home-fail-to-load";
import SectionHeading from "./section-heading";

const POSTS = 4;

export default function HomeDiscuss() {
  const t = useTranslations("home");
  const { data, isLoading, error, refetch } = usePosts(1, POSTS);
  const posts = data?.items.map(mapPostResponse) ?? [];

  return (
    <div>
      <SectionHeading title={t("latestDiscussions")} href="/discuss" />
      {isLoading ? (
        <div className="divide-y divide-border">
          {Array.from({ length: POSTS }).map((_, index) => (
            <div key={index} className="space-y-2 py-3">
              <Skeleton className="h-3 w-32" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-3 w-24" />
            </div>
          ))}
        </div>
      ) : error && !data ? (
        <HomeFailToLoad
          message={t("failedToLoadDiscussions")}
          onRetry={() => refetch()}
        />
      ) : posts.length === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">
          {t("noPostsAvailable")}
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {posts.map((post) => (
            <li key={post.id}>
              <Link href={`/discuss/${post.id}`} className="group block py-3">
                {/* A post makes little sense without the match it is about */}
                {post.groupName && (
                  <p className="truncate text-xs text-muted-foreground">
                    {post.groupName}
                  </p>
                )}
                <p className="my-0.5 line-clamp-2 text-sm leading-relaxed text-foreground group-hover:underline">
                  {post.content}
                </p>
                <p className="text-xs text-muted-foreground">
                  {post.author.name}
                  <span aria-hidden> · </span>
                  <RelativeTime value={post.createdAt} />
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
