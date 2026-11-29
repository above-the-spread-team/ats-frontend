// TEMPORARY probe (see src/instrumentation.ts): on-demand ISR page that calls notFound()
// for slugs starting with "missing". Remove with the probe.
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";

export const revalidate = 60;

export async function generateStaticParams() {
  return [];
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  if (slug.startsWith("missing")) notFound();
  return (
    <p className="p-6 text-sm">
      isr-h ok · {locale} · {slug}
    </p>
  );
}
