"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import Nav, { type NavTab } from "@/components/common/nav";
import { Skeleton } from "@/components/ui/skeleton";
import { useUnreadCount } from "@/services/fastapi/notification";
import type { User, UserPublicResponse } from "@/type/fastapi/user";
import Notification from "./notification";
import ProfileHeader from "./profile-header";
import UserGroups from "./user-groups";
import UserPosts from "./user-posts";
import UserPredictions from "./user-predictions";

type ProfileTab = "predictions" | "posts" | "groups" | "notifications";

export function ProfileSkeleton() {
  return (
    <div className="min-h-[80vh] bg-white dark:bg-background" aria-hidden>
      <div className="bg-primary">
        <div className="mx-auto max-w-6xl px-4 pb-6 pt-5 md:pb-8 md:pt-8">
          <div className="flex items-center gap-3.5 md:gap-5">
            <Skeleton className="h-14 w-14 rounded-full bg-white/15 md:h-[76px] md:w-[76px]" />
            <div className="space-y-2">
              <Skeleton className="h-6 w-36 bg-white/15" />
              <Skeleton className="h-4 w-28 bg-white/15" />
            </div>
          </div>
          <Skeleton className="mt-7 h-[196px] w-full bg-white/10 md:h-[108px]" />
        </div>
      </div>
      <div className="h-[45px] border-b border-border" />
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-6 md:py-8">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-12 w-full" />
        ))}
      </div>
    </div>
  );
}

/**
 * A profile: the record on top, then predictions, posts and groups. `account` is set when people
 * look at their own, which adds notifications and the account settings.
 */
export default function ProfileView({
  user,
  account,
}: {
  /** Public profile; missing while it loads (or fails) on somebody's own page */
  user?: UserPublicResponse;
  account?: User;
}) {
  const t = useTranslations("profile");
  const searchParams = useSearchParams();
  const { data: unread } = useUnreadCount(!!account);

  const person = user ?? account;
  if (!person) return null;

  const tabs: NavTab<ProfileTab>[] = [
    { id: "predictions", label: t("predictions") },
    { id: "posts", label: t("posts"), count: user?.post_count },
    { id: "groups", label: t("groups"), count: user?.group_count },
  ];
  if (account) {
    tabs.push({
      id: "notifications",
      label: t("notifications"),
      count: unread?.unread_count,
    });
  }

  const requested = searchParams.get("tab");
  const activeTab = tabs.find((tab) => tab.id === requested)?.id ?? "predictions";

  const selectTab = (tab: ProfileTab) => {
    if (tab === activeTab) return;
    const url = new URL(window.location.href);
    url.searchParams.set("tab", tab);
    // Same as the match page: instant, keeps the scroll position, and Back works
    window.history.pushState(null, "", url);
  };

  return (
    <div className="min-h-[80vh] bg-white dark:bg-background">
      <ProfileHeader
        userId={person.id}
        username={person.username}
        avatarUrl={person.avatar_url}
        joinedAt={person.created_at}
        likes={user?.total_likes}
        account={account}
      />
      <Nav
        tabs={tabs}
        activeTab={activeTab}
        onSelect={selectTab}
        containerClassName="mx-auto max-w-6xl md:px-4"
      />
      <div className="mx-auto max-w-6xl px-4 pb-10 pt-6 md:pb-14 md:pt-8">
        {activeTab === "predictions" && (
          <UserPredictions userId={person.id} isSelf={!!account} />
        )}
        {activeTab === "posts" && (
          <div className="mx-auto max-w-3xl">
            <UserPosts userId={person.id} isSelf={!!account} />
          </div>
        )}
        {activeTab === "groups" && (
          <UserGroups userId={person.id} isSelf={!!account} />
        )}
        {activeTab === "notifications" && (
          <div className="mx-auto max-w-3xl">
            <Notification />
          </div>
        )}
      </div>
    </div>
  );
}
