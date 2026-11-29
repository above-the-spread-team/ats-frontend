// TEMPORARY probe: metadata reading the locale from next-intl, plain component.
import type { Metadata } from "next";
import { getLocale } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return { title: `nf-j ${locale}` };
}

export default function NotFound() {
  return <p className="p-6 text-sm">nf-j</p>;
}
