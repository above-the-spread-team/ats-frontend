"use client";

import { Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import Header from "@/components/layout/header";
import { useSidebar } from "@/app/[locale]/(features)/discuss/_contexts/sidebar-context";

/** The normal header plus the button that opens the discuss sidebar. */
export default function DiscussMobileHeader() {
  const { toggleSidebar } = useSidebar();
  const t = useTranslations("header");

  return (
    <Header
      leading={
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={t("openMenu")}
          className="-ml-2 flex h-10 w-10 items-center justify-center rounded-full text-foreground"
        >
          <Menu aria-hidden className="h-6 w-6" />
        </button>
      }
    />
  );
}
