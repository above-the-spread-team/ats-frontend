// TEMPORARY probe (see src/instrumentation.ts): like zz-isr-b, but outside the (features)
// layout — only the root [locale] layout wraps it. Remove with the probe.
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

export const revalidate = 60;

export async function generateStaticParams() {
  return [];
}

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
      isr-d ok · {locale} · {slug} · rendered {new Date().toISOString()}
    </p>
  );
}
