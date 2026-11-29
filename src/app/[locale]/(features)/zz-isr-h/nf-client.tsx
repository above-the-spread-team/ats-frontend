"use client";

// TEMPORARY probe: see ./not-found.tsx
import { useLocale, useTranslations } from "next-intl";

export default function NotFoundClient() {
  const t = useTranslations("notFound");
  const locale = useLocale();
  return (
    <p className="p-6 text-sm">
      nf-h · {locale} · {t("title")}
    </p>
  );
}
