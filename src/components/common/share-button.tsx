"use client";

import { Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";
import { absoluteUrl, currentPageUrl, shareLink } from "@/lib/share";
import { cn } from "@/lib/utils";

/**
 * Runs the share flow for a link and reports the outcome that needs saying: "copied" (the
 * share sheet speaks for itself, and a closed sheet needs no message).
 */
export function useShare() {
  const t = useTranslations("common");
  return async ({ path, title }: { path?: string; title?: string }) => {
    const outcome = await shareLink({
      url: path ? absoluteUrl(path) : currentPageUrl(),
      title,
    });
    if (outcome === "copied") toast.success(t("linkCopied"));
    if (outcome === "failed") toast.error(t("copyFailed"));
  };
}

interface ShareButtonProps {
  /** App path to share (with its locale prefix). Defaults to the page being read. */
  path?: string;
  title?: string;
  className?: string;
}

/** Icon button: system share sheet on phones, "link copied" elsewhere. */
export default function ShareButton({ path, title, className }: ShareButtonProps) {
  const t = useTranslations("common");
  const share = useShare();
  return (
    <button
      type="button"
      onClick={() => share({ path, title })}
      aria-label={t("share")}
      title={t("share")}
      className={cn(
        "flex min-h-9 min-w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-primary-font focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <Share2 className="h-5 w-5" aria-hidden />
    </button>
  );
}
