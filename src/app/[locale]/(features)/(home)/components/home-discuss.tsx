"use client";

import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { usePosts } from "@/services/fastapi/posts";
import { Skeleton } from "@/components/ui/skeleton";
import UserIcon from "@/components/common/user-icon";
import { mapPostResponse } from "@/app/[locale]/(features)/discuss/_components/post-card";
import { RelativeTime } from "@/components/common/relative-time";
import HomeFailToLoad from "./home-fail-to-load";
import SectionHeading from "./section-heading";

const POSTS = 8;

export default function HomeDiscuss() {
  const { data: postsData, isLoading, error } = usePosts(1, POSTS);
  const t = useTranslations("home");

  if (isLoading) {
    return (
      <div className="w-full">
        <div className="px-2 mb-2">
          <Skeleton className="h-7 w-44" />
        </div>
        <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
          <div className="divide-y divide-border">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-8 w-8 rounded-full flex-shrink-0" />
                  <Skeleton className="h-4 flex-1" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full">
        <SectionHeading title={t("latestDiscussions")} href="/discuss" />
        <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
          <HomeFailToLoad message={t("failedToLoadDiscussions")} />
        </div>
      </div>
    );
  }

  if (!postsData || postsData.items.length === 0) {
    return (
      <div className="w-full">
        <SectionHeading title={t("latestDiscussions")} href="/discuss" />
        <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
          <div className="p-4 text-center">
            <p className="text-sm text-muted-foreground">{t("noPostsAvailable")}</p>
          </div>
        </div>
      </div>
    );
  }

  const posts = postsData.items.map(mapPostResponse);

  return (
    <div className="w-full">
        <SectionHeading title={t("latestDiscussions")} href="/discuss" />
      <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
        <div className="divide-y divide-border">
          {posts.map((post) => (
            <Link
              key={post.id}
              href={`/discuss/${post.id}`}
              className="group block transition-colors hover:bg-muted/50"
            >
              <div className="flex items-start gap-3 px-3 py-2.5">
                <div className="mt-0.5 flex-shrink-0">
                  <UserIcon
                    avatarUrl={post.author.avatar}
                    name={post.author.name}
                    size="small"
                    variant="primary"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  {/* A post makes little sense without the match it is about */}
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span className="truncate font-semibold">
                      {post.groupName ?? post.author.name}
                    </span>
                    <span aria-hidden>·</span>
                    <span className="flex-shrink-0">
                      <RelativeTime value={post.createdAt} />
                    </span>
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-sm font-medium text-foreground transition-colors group-hover:text-primary-font">
                    {post.content}
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
