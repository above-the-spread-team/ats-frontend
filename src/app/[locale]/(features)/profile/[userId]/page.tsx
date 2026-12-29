"use client";

import { Suspense, useEffect } from "react";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import LoadError from "@/components/common/load-error";
import { httpStatusOf } from "@/lib/http-error";
import { useCurrentUser } from "@/services/fastapi/oauth";
import { useUser } from "@/services/fastapi/user";
import ProfileView, { ProfileSkeleton } from "../_components/profile-view";

function UserProfile() {
  const t = useTranslations("profile");
  const router = useRouter();
  const { userId: param } = useParams<{ userId: string }>();
  const isMe = param === "me";
  const userId = /^[1-9]\d*$/.test(param) ? Number(param) : null;

  const { data: currentUser } = useCurrentUser();
  const { data: user, error, isLoading, refetch } = useUser(userId);

  // /profile answers "me", signed-out visitors included
  useEffect(() => {
    if (isMe) router.replace("/profile");
  }, [isMe, router]);

  if (isMe) return <ProfileSkeleton />;

  if (userId === null || (!user && httpStatusOf(error) === 404)) {
    return (
      <p className="flex min-h-[50vh] items-center justify-center px-4 text-center text-muted-foreground">
        {t("userNotFound")}
      </p>
    );
  }
  if (!user && error && !isLoading) {
    return <LoadError onRetry={() => refetch()} className="min-h-[50vh]" />;
  }
  if (!user) return <ProfileSkeleton />;

  return (
    <ProfileView
      user={user}
      account={currentUser?.id === user.id ? currentUser : undefined}
    />
  );
}

export default function UserProfilePage() {
  // useSearchParams (?tab=) needs a Suspense boundary
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <UserProfile />
    </Suspense>
  );
}
