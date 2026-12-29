"use client";

import type { ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import UserIcon from "@/components/common/user-icon";
import { formatShortDate } from "@/lib/format";
import type { User } from "@/type/fastapi/user";
import AvatarPicker from "./avatar-picker";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-t border-border py-3 text-sm">
      <dt className="flex-shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-right font-medium text-foreground">
        {children}
      </dd>
    </div>
  );
}

/** What only the account's owner needs to see. It used to be the first thing on the profile. */
export default function AccountSettings({
  account,
  children,
}: {
  account: User;
  /** The button that opens it */
  children: ReactNode;
}) {
  const t = useTranslations("profile");
  const tc = useTranslations("common");
  const locale = useLocale();

  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md bg-card">
        <DialogHeader className="text-left">
          <DialogTitle>{t("accountSettings")}</DialogTitle>
          <DialogDescription>{t("accountSettingsNote")}</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-4">
          <UserIcon
            avatarUrl={account.avatar_url}
            name={account.username}
            size="large"
            className="!h-16 !w-16 text-xl"
          />
          <AvatarPicker>
            {({ open, isPending }) => (
              <Button
                type="button"
                variant="outline"
                className="h-11 rounded-full px-5"
                onClick={open}
                disabled={isPending}
              >
                {t("changePhoto")}
              </Button>
            )}
          </AvatarPicker>
        </div>
        <dl>
          <Row label={t("username")}>{account.username}</Row>
          <Row label={tc("email")}>
            {account.email}
            {account.email_verified && (
              <span className="mt-0.5 flex items-center justify-end gap-1 text-xs font-medium text-green-700 dark:text-green-400">
                <CheckCircle2 aria-hidden className="h-3.5 w-3.5" />
                {t("emailVerified")}
              </span>
            )}
          </Row>
          <Row label={t("joined")}>{formatShortDate(account.created_at, locale)}</Row>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
