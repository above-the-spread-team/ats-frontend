"use client";

import { usePathname, useRouter } from "@/i18n/navigation";
import { discussReturnPath } from "@/lib/discuss-return";
import { useTranslations } from "next-intl";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BackToDiscussionProps {
  /** Defaults to the list the reader came from */
  href?: string;
  label?: string;
  variant?: "ghost" | "outline";
  className?: string;
  tabIndex?: number;
  onClick?: () => void;
}

export default function BackToDiscussion({
  href,
  label,
  variant = "ghost",
  className,
  tabIndex,
  onClick,
}: BackToDiscussionProps) {
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations("discuss");

  const displayLabel = label ?? t("backToDiscussion");

  const handleClick = () => {
    if (onClick) {
      onClick();
      return;
    }
    router.push(href ?? discussReturnPath(pathname));
  };

  return (
    <Button
      variant={variant}
      onClick={handleClick}
      tabIndex={tabIndex}
      className={className}
    >
      <ArrowLeft className="w-4 h-4 text-muted-foreground mr-2" />
      <span className="text-sm text-muted-foreground font-medium">{displayLabel}</span>
    </Button>
  );
}
