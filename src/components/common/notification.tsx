"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { toast } from "react-toastify";
import { useTranslations } from "next-intl";
import { IoChatbubbles } from "react-icons/io5";
import { Link } from "@/i18n/navigation";
import { FixtureDualTeamIcon } from "@/components/common/fixture-dual-team-icon";
import UserIcon from "@/components/common/user-icon";
import { BellIcon } from "@/components/common/animated-icons";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useQueryClient } from "@tanstack/react-query";
import {
  useUnreadCount,
  useNotifications,
  useRecentUnreadPoll,
  useMarkNotificationsRead,
} from "@/services/fastapi/notification";
import {
  formatNotificationMessage,
  getNotificationLink,
} from "@/lib/notification";
import { formatTimeAgo } from "@/app/[locale]/(features)/discuss/_components/comment-item";

export { formatNotificationMessage, getNotificationLink };

/** Toast content: avatar + message, used for notification toasts. */
export function NotificationToastContent({
  message,
  avatarUrl,
  name,
  variant = "primary",
  homeTeamLogo,
  awayTeamLogo,
  homeTeamName,
  awayTeamName,
  isModeration = false,
}: {
  message: string;
  avatarUrl: string | null;
  name: string;
  variant?: "primary" | "muted";
  homeTeamLogo?: string | null;
  awayTeamLogo?: string | null;
  homeTeamName?: string;
  awayTeamName?: string;
  isModeration?: boolean;
}) {
  const showDualIcon = homeTeamLogo != null || awayTeamLogo != null;
  return (
    <div className="flex items-center gap-3 p-3 min-w-0">
      {showDualIcon ? (
        <FixtureDualTeamIcon
          homeTeamLogo={homeTeamLogo}
          awayTeamLogo={awayTeamLogo}
          homeTeamName={homeTeamName}
          awayTeamName={awayTeamName}
          size="md"
        />
      ) : isModeration ? (
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-muted ring-2 ring-border/50">
          <IoChatbubbles className="h-6 w-6 text-primary-font" />
        </div>
      ) : (
        <UserIcon
          avatarUrl={avatarUrl}
          name={name}
          size="small"
          variant={variant}
          className="!h-10 !w-10 flex-shrink-0 ring-2 ring-border/50"
        />
      )}
      <p className="text-sm font-medium text-foreground line-clamp-2 flex-1 min-w-0">
        {message}
      </p>
    </div>
  );
}

const NOTIFICATION_LAST_SEEN_ID_KEY = "notification_last_seen_id";

function getLastSeenId(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = localStorage.getItem(NOTIFICATION_LAST_SEEN_ID_KEY);
    if (raw == null) return 0;
    const n = parseInt(raw, 10);
    return Number.isNaN(n) ? 0 : n;
  } catch {
    return 0;
  }
}

function setLastSeenId(id: number): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(NOTIFICATION_LAST_SEEN_ID_KEY, String(id));
  } catch {
    // ignore
  }
}

/** Poll for unread and show toasts for items newer than last seen; mark as read only when user clicks toast. */
function useNotificationToasts(authenticated: boolean) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: recentPollData } = useRecentUnreadPoll(authenticated);
  const markRead = useMarkNotificationsRead();
  const t = useTranslations("notification");

  useEffect(() => {
    const items = recentPollData?.items ?? [];
    if (items.length === 0) return;
    const lastSeenId = getLastSeenId();
    const newItems = items.filter((item) => item.id > lastSeenId);
    if (newItems.length === 0) {
      const maxId = Math.max(...items.map((i) => i.id));
      if (maxId > lastSeenId) setLastSeenId(maxId);
      return;
    }
    if (lastSeenId === 0) {
      setLastSeenId(Math.max(...items.map((i) => i.id)));
      return;
    }
    // Prefix invalidation covers list, unread count, and poll in one call
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
    newItems.forEach((item) => {
      const message = formatNotificationMessage(item, t);
      const link = getNotificationLink(item);
      const isPrediction = item.notification_type === "prediction_result";
      const isModeration = item.notification_type === "moderation_report";
      const meta = item.metadata;
      const homeTeamLogo =
        isPrediction && meta && typeof meta.home_team_logo === "string"
          ? meta.home_team_logo
          : null;
      const awayTeamLogo =
        isPrediction && meta && typeof meta.away_team_logo === "string"
          ? meta.away_team_logo
          : null;
      const homeTeamName =
        isPrediction && meta && typeof meta.home_team === "string"
          ? meta.home_team
          : undefined;
      const awayTeamName =
        isPrediction && meta && typeof meta.away_team === "string"
          ? meta.away_team
          : undefined;
      const showGroupIcon =
        !isPrediction && !isModeration && !!item.group_avatar_url;
      const avatarUrl = showGroupIcon
        ? item.group_avatar_url
        : (item.sender?.avatar_url ?? null);
      const name = showGroupIcon
        ? t("group")
        : (item.sender?.username ?? t("someone"));
      const iconVariant = showGroupIcon || item.sender ? "primary" : "muted";
      const notificationId = item.id;
      toast(
        <NotificationToastContent
          message={message}
          avatarUrl={avatarUrl}
          name={name}
          variant={iconVariant}
          homeTeamLogo={homeTeamLogo}
          awayTeamLogo={awayTeamLogo}
          homeTeamName={homeTeamName}
          awayTeamName={awayTeamName}
          isModeration={isModeration}
        />,
        {
          position: "bottom-right",
          autoClose: 10000,
          icon: false,
          onClick: () => {
            markRead.mutate({ notification_ids: [notificationId] });
            if (link) router.push(link);
          },
          style: { cursor: "pointer" },
          className: "notification-toast",
        },
      );
    });
    setLastSeenId(Math.max(...newItems.map((i) => i.id)));
  }, [recentPollData?.items, markRead, router, queryClient, t]);
}

export interface NotificationBellProps {
  authenticated: boolean;
  /** Optional class for the trigger button wrapper. */
  className?: string;
}

/**
 * Bell icon with unread badge and dropdown of notifications.
 * When authenticated: runs 3-min poll and shows toasts for new items; marks as read on click (toast or dropdown item).
 */
export function NotificationBell({
  authenticated,
  className,
}: NotificationBellProps) {
  useNotificationToasts(authenticated);

  const t = useTranslations("notification");
  // Relative-time strings live with the discuss copy
  const td = useTranslations("discuss");
  const { data: unreadData } = useUnreadCount(authenticated);
  // Dropdown shows all (read+unread); poll is unread-only for toasts, so we keep both queries.
  const { data: notificationsData } = useNotifications(
    1,
    20,
    false,
    undefined,
    authenticated,
  );
  const unreadCount = authenticated ? (unreadData?.unread_count ?? 0) : 0;
  const allItems = authenticated ? (notificationsData?.items ?? []) : [];
  const markRead = useMarkNotificationsRead();
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // The bell rings when it is pressed and when the count goes up while the page is open — not on
  // page load, where the count goes from unknown to its first value
  const [ringing, setRinging] = useState(false);
  const stopRinging = () => setRinging(false);
  const knownCount = authenticated ? unreadData?.unread_count : undefined;
  const previousCount = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (
      knownCount !== undefined &&
      previousCount.current !== undefined &&
      knownCount > previousCount.current
    ) {
      setRinging(true);
    }
    previousCount.current = knownCount;
  }, [knownCount]);

  if (!authenticated) {
    return (
      <Link
        href="/profile"
        className={`relative inline-flex items-center justify-center h-9 w-9 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition-colors ${className ?? ""}`}
        aria-label={t("notifications")}
        onClick={() => setRinging(true)}
      >
        <BellIcon ringing={ringing} onRingEnd={stopRinging} />
      </Link>
    );
  }

  return (
    <DropdownMenu
      open={dropdownOpen}
      onOpenChange={(open) => {
        setDropdownOpen(open);
        if (open) setRinging(true);
        if (open && allItems.length > 0) {
          const last = getLastSeenId();
          const maxId = Math.max(...allItems.map((i) => i.id), last);
          setLastSeenId(maxId);
        }
      }}
    >
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={`relative inline-flex items-center justify-center h-9 w-9 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground data-[state=open]:bg-muted data-[state=open]:text-foreground transition-colors outline-none ${className ?? ""}`}
          aria-label={
            unreadCount > 0
              ? t("unread", { count: unreadCount })
              : t("notifications")
          }
        >
          <BellIcon
            filled={unreadCount > 0}
            ringing={ringing}
            onRingEnd={stopRinging}
          />
          {unreadCount > 0 && (
            <span
              key={unreadCount}
              className="bell-badge absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary-solid px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-background"
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-80 mr-2 mt-2 md:mr-7 overflow-hidden p-0 flex flex-col"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-border/60 px-3 py-2">
          <span className="text-sm font-semibold text-foreground">
            {t("notifications")}
          </span>
          <DropdownMenuItem asChild className="px-2 py-1">
            <Link
              href="/profile?tab=notifications"
              className="text-sm font-semibold text-primary-font"
              onClick={() => setDropdownOpen(false)}
            >
              {t("viewAll")}
            </Link>
          </DropdownMenuItem>
        </div>
        <ScrollArea className="h-[min(70vh,320px)]">
          {allItems.length === 0 ? (
            <div className="flex items-center justify-center h-[min(70vh,320px)]">
              <p className="text-sm font-semibold text-muted-foreground">
                {t("noNotifications")}
              </p>
            </div>
          ) : (
            <div className="py-1">
              {allItems.map((item) => {
                const href = getNotificationLink(item);
                const isPrediction =
                  item.notification_type === "prediction_result";
                const isModeration =
                  item.notification_type === "moderation_report";
                const meta = item.metadata;
                const showGroupIcon =
                  !isPrediction && !isModeration && !!item.group_avatar_url;
                const isRead = !!item.read_at;
                const content = (
                  <div
                    className={`px-3 py-2 flex gap-2 items-center hover:bg-muted/50 cursor-pointer`}
                  >
                    {isPrediction ? (
                      <FixtureDualTeamIcon
                        homeTeamLogo={
                          meta && typeof meta.home_team_logo === "string"
                            ? meta.home_team_logo
                            : null
                        }
                        awayTeamLogo={
                          meta && typeof meta.away_team_logo === "string"
                            ? meta.away_team_logo
                            : null
                        }
                        homeTeamName={
                          meta && typeof meta.home_team === "string"
                            ? meta.home_team
                            : undefined
                        }
                        awayTeamName={
                          meta && typeof meta.away_team === "string"
                            ? meta.away_team
                            : undefined
                        }
                        size="sm"
                      />
                    ) : isModeration ? (
                      <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-muted ring-1 ring-border/50">
                        <IoChatbubbles className="h-6 w-6 text-primary-font" />
                      </div>
                    ) : (
                      <UserIcon
                        avatarUrl={
                          showGroupIcon
                            ? item.group_avatar_url
                            : (item.sender?.avatar_url ?? null)
                        }
                        name={
                          showGroupIcon
                            ? t("group")
                            : (item.sender?.username ?? "?")
                        }
                        size="small"
                        variant={
                          showGroupIcon || item.sender ? "primary" : "muted"
                        }
                        className="!h-8 !w-8 ring-1 ring-border/50"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm  font-medium line-clamp-2 w-[210px] ${isRead ? "text-muted-foreground/80" : "text-foreground"}`}
                      >
                        {formatNotificationMessage(item, t)}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {formatTimeAgo(item.created_at, td)}
                      </p>
                    </div>
                    {!isRead && (
                      <span
                        className="h-2 w-2 flex-shrink-0 rounded-full bg-primary-font/80"
                        aria-hidden
                      />
                    )}
                  </div>
                );
                const markThisRead = () => {
                  if (!isRead) markRead.mutate({ notification_ids: [item.id] });
                  setDropdownOpen(false);
                };
                if (href) {
                  return (
                    <DropdownMenuItem key={item.id} asChild className="p-0">
                      <Link
                        href={href}
                        onClick={markThisRead}
                        className="block w-full"
                      >
                        {content}
                      </Link>
                    </DropdownMenuItem>
                  );
                }
                return (
                  <DropdownMenuItem
                    key={item.id}
                    onSelect={markThisRead}
                    className="block p-0"
                  >
                    {content}
                  </DropdownMenuItem>
                );
              })}
            </div>
          )}
        </ScrollArea>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
