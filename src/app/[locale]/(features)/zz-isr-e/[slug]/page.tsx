// TEMPORARY probe (see src/instrumentation.ts): like zz-isr-b, but made static with
// `dynamic = "force-static"` instead of an empty generateStaticParams. Remove with the probe.
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

export const dynamic = "force-static";
export const revalidate = 60;

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  return (
    <p className="p-6 text-sm">
      isr-e ok · {locale} · {slug} · rendered {new Date().toISOString()}
    </p>
  );
}
