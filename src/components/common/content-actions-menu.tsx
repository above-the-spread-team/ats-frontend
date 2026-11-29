"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Edit, EllipsisVertical, Flag, Share2, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getPathname, useRouter } from "@/i18n/navigation";
import { loginHref } from "@/lib/login-redirect";
import { canModerate } from "@/lib/roles";
import { useCurrentUser } from "@/services/fastapi/oauth";
import type { ReportTarget } from "@/services/fastapi/reports";
import ReportDialog from "./report-dialog";
import { useShare } from "./share-button";

interface ContentActionsMenuProps {
  targetType: ReportTarget;
  targetId: number;
  /** The signed-in reader wrote this */
  isAuthor: boolean;
  /** Author only */
  onEdit?: () => void;
  /** Author, or a moderator removing someone else's content */
  onDelete?: () => void;
  deleteDisabled?: boolean;
  /** App path of the content (without locale prefix); omit when it has no page of its own */
  sharePath?: string;
  shareTitle?: string;
  /** `md` for a post card header, `sm` inside a comment row */
  size?: "md" | "sm";
}

/**
 * The "⋮" menu of a post or a comment. One component so the three places that have such a
 * menu offer the same things in the same order:
 *   Share · Edit (author) · Delete (author or moderator) · Report (everyone else)
 * Signed-out readers see Report too; choosing it takes them to sign in.
 */
export default function ContentActionsMenu({
  targetType,
  targetId,
  isAuthor,
  onEdit,
  onDelete,
  deleteDisabled = false,
  sharePath,
  shareTitle,
  size = "md",
}: ContentActionsMenuProps) {
  const t = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const share = useShare();
  const { data: currentUser } = useCurrentUser();
  const [reportOpen, setReportOpen] = useState(false);

  const canEdit = isAuthor && !!onEdit;
  const canDelete = !!onDelete && (isAuthor || canModerate(currentUser));
  const canReport = !isAuthor;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={t("moreActions")}
            className={
              size === "md"
                ? "flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                : "flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            }
          >
            <EllipsisVertical className="h-4 w-4" aria-hidden />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {sharePath && (
            <DropdownMenuItem
              className="cursor-pointer"
              onClick={() =>
                share({
                  path: getPathname({ href: sharePath, locale }),
                  title: shareTitle,
                })
              }
            >
              <Share2 className="mr-2 h-4 w-4" aria-hidden />
              {t("share")}
            </DropdownMenuItem>
          )}
          {canEdit && (
            <DropdownMenuItem className="cursor-pointer" onClick={onEdit}>
              <Edit className="mr-2 h-4 w-4" aria-hidden />
              {t("edit")}
            </DropdownMenuItem>
          )}
          {canDelete && (
            <DropdownMenuItem
              onClick={onDelete}
              disabled={deleteDisabled}
              className="cursor-pointer text-destructive-foreground focus:text-destructive-foreground"
            >
              <Trash2 className="mr-2 h-4 w-4" aria-hidden />
              {t("delete")}
            </DropdownMenuItem>
          )}
          {canReport && (
            <>
              {(sharePath || canDelete) && <DropdownMenuSeparator />}
              <DropdownMenuItem
                className="cursor-pointer"
                onClick={() => {
                  if (!currentUser) {
                    router.push(loginHref());
                    return;
                  }
                  setReportOpen(true);
                }}
              >
                <Flag className="mr-2 h-4 w-4" aria-hidden />
                {t("report")}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {canReport && (
        <ReportDialog
          open={reportOpen}
          onOpenChange={setReportOpen}
          targetType={targetType}
          targetId={targetId}
        />
      )}
    </>
  );
}
