// TEMPORARY probe (see src/instrumentation.ts): like zz-isr-b, but with a hyphenated param
// name, as the article route has. Remove with the probe.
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
  params: Promise<{ locale: string; "new-id": string }>;
}) {
  const resolved = await params;
  setRequestLocale(resolved.locale);
  return (
    <p className="p-6 text-sm">
      isr-c ok · {resolved.locale} · {resolved["new-id"]} · rendered{" "}
      {new Date().toISOString()}
    </p>
  );
}
