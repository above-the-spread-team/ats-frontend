"use client";

import { useParams } from "next/navigation";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import BackToDiscussion from "@/components/common/back-to-discussion";
import { useCurrentUser } from "@/services/fastapi/oauth";
import { useGroup } from "@/services/fastapi/groups";
import CreateEditGroup from "../../_components/create-edit-group";
import { loginHref } from "@/lib/login-redirect";

export default function EditGroupPage() {
  const t = useTranslations("discuss");
  const tc = useTranslations("common");
  const router = useRouter();
  const params = useParams();
  const { data: currentUser, isLoading: isLoadingUser } = useCurrentUser();

  const groupIdParam = params["group-id"] as string | undefined;
  const groupId = groupIdParam ? parseInt(groupIdParam, 10) : null;
  const validGroupId =
    groupId && !isNaN(groupId) && groupId > 0 ? groupId : null;

  // Fetch group data to verify ownership
  const { data: groupData, isLoading: isLoadingGroup } = useGroup(validGroupId);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isLoadingUser && !currentUser) {
      router.replace(loginHref());
    }
  }, [currentUser, isLoadingUser, router]);

  // Redirect if not owner
  useEffect(() => {
    if (
      !isLoadingUser &&
      !isLoadingGroup &&
      currentUser &&
      groupData &&
      currentUser.id !== groupData.owner_id
    ) {
      // User is not the owner, redirect to group page
      router.push(`/discuss/group-posts/${validGroupId}`);
    }
  }, [
    currentUser,
    groupData,
    isLoadingUser,
    isLoadingGroup,
    router,
    validGroupId,
  ]);

  // Show loading or nothing while checking auth
  if (isLoadingUser || !currentUser) {
    return null;
  }

  // Show loading while fetching group
  if (isLoadingGroup || !validGroupId) {
    return (
      <>
        <BackToDiscussion className="" />
        <div className="flex items-center justify-center py-8">
          <p className="text-muted-foreground">{tc("loading")}</p>
        </div>
      </>
    );
  }

  // Show error if group not found or user is not owner
  if (!groupData || (currentUser && currentUser.id !== groupData.owner_id)) {
    return (
      <>
        <BackToDiscussion className="" />
        <div className="text-center py-8">
          <p className="text-destructive font-medium">
            {!groupData
              ? t("groupNotFound")
              : t("noPermissionEditGroup")}
          </p>
          <Button
            variant="outline"
            onClick={() => router.push("/discuss")}
            className="mt-4 rounded-xl"
          >
            {t("backToDiscussion")}
          </Button>
        </div>
      </>
    );
  }

  return (
    <>
      {/* Edit Group Form */}
      <CreateEditGroup groupId={validGroupId} />
    </>
  );
}
