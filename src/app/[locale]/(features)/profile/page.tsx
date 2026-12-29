"use client";

import { Suspense, useEffect } from "react";
import { useRouter } from "@/i18n/navigation";
import LoadError from "@/components/common/load-error";
import { httpStatusOf } from "@/lib/http-error";
import { loginHref } from "@/lib/login-redirect";
import { useCurrentUser } from "@/services/fastapi/oauth";
import { useUser } from "@/services/fastapi/user";
import ProfileView, { ProfileSkeleton } from "./_components/profile-view";

function MyProfile() {
  const router = useRouter();
  const { data: account, isLoading, error, refetch } = useCurrentUser();
  const { data: user } = useUser(account?.id ?? null);

  // 401 = signed out, 403 = account not usable (unverified / deactivated): both need the
  // login screen. Anything else is an outage and gets a retry instead of an endless skeleton.
  const needsSignIn =
    !account && !!error && [401, 403].includes(httpStatusOf(error) ?? 0);

  useEffect(() => {
    if (needsSignIn) router.replace(loginHref());
  }, [needsSignIn, router]);

  if (!account && error && !needsSignIn && !isLoading) {
    return <LoadError onRetry={() => refetch()} className="min-h-[50vh]" />;
  }
  if (!account) return <ProfileSkeleton />;

  return <ProfileView user={user} account={account} />;
}

export default function MyProfilePage() {
  // useSearchParams (?tab=) needs a Suspense boundary
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <MyProfile />
    </Suspense>
  );
}
