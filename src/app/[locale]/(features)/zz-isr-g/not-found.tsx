// TEMPORARY probe: static metadata, server component reading the locale from next-intl.
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

export const metadata: Metadata = { title: "404" };

export default async function NotFound() {
  const locale = await getLocale();
  const t = await getTranslations({ locale, namespace: "notFound" });
  return (
    <p className="p-6 text-sm">
      nf-g · {locale} · {t("title")}
    </p>
  );
}
