import type { NotificationItem } from "@/type/fastapi/notification";
import { gamePath } from "@/lib/game-url";

/** `useTranslations("notification")` — typed loosely so this file stays free of React. */
export type NotificationTranslator = (
  key: string,
  values?: Record<string, string | number>,
) => string;

/**
 * Human-readable message for a notification ("Alice liked your post"), in the reader's
 * language. Types mirror `NotificationType` in ats-backend/app/models/notification.py —
 * add a case here (and a `notification.messages.*` string in all four locales) whenever
 * the backend gains one; unknown types fall back to a neutral sentence instead of leaking
 * the raw type name.
 */
export function formatNotificationMessage(
  item: NotificationItem,
  t: NotificationTranslator,
): string {
  const sender = item.sender?.username ?? t("someone");
  const meta = item.metadata;

  switch (item.notification_type) {
    case "like":
      return t("messages.like", { sender });
    case "like_comment":
      return t("messages.likeComment", { sender });
    case "comment":
      return t("messages.comment", { sender });
    case "reply_to_comment":
      return t("messages.replyToComment", { sender });
    case "new_follower":
      return t("messages.newFollower", { sender });
    case "follow_request":
      return t("messages.followRequest", { sender });
    case "follow_approved":
      return t("messages.followApproved");
    case "banned":
      return t("messages.banned");
    case "unbanned":
      return t("messages.unbanned");
    case "removed_from_group":
      return t("messages.removedFromGroup");
    case "group_deleted":
      return t("messages.groupDeleted");
    case "prediction_result":
      if (
        meta &&
        typeof meta.home_team === "string" &&
        typeof meta.away_team === "string"
      ) {
        return t("messages.predictionCorrectMatch", {
          home: meta.home_team,
          away: meta.away_team,
        });
      }
      return t("messages.predictionCorrect");
    case "moderation_report": {
      const result =
        meta && typeof meta.moderation_result === "string"
          ? meta.moderation_result
          : null;
      if (result === "published") return t("messages.moderationApproved");
      if (result === "rejected") return t("messages.moderationRejected");
      return t("messages.moderationResult");
    }
    default:
      return t("messages.generic");
  }
}

/**
 * Returns the app route for a notification (post page, group page, or null).
 * follow_request goes straight to the pending tab so owners can act immediately.
 */
export function getNotificationLink(item: NotificationItem): string | null {
  const meta = item.metadata;
  if (!meta) return null;
  // The group no longer exists (or the reader can no longer open it) — a link would 404
  if (
    item.notification_type === "group_deleted" ||
    item.notification_type === "banned" ||
    item.notification_type === "removed_from_group"
  ) {
    return null;
  }
  if (typeof meta.post_id === "number") return `/discuss/${meta.post_id}`;
  if (typeof meta.fixture_id === "number")
    return gamePath({ id: meta.fixture_id });
  if (typeof meta.group_id === "number") {
    const base = `/discuss/group-posts/${meta.group_id}`;
    if (item.notification_type === "follow_request")
      return `${base}?view=pending`;
    return base;
  }
  return null;
}
