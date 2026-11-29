import type { Metadata } from "next";
import NotFoundContent from "@/components/common/not-found-content";

// This file must not call next-intl's server API (getLocale / getTranslations), in the
// component or in generateMetadata.
//
// Next.js passes no params to not-found.tsx, so on the server the locale could only come from
// the request headers — and a route that is statically cached on demand (ISR) is not allowed
// to read them: when such a page called notFound(), Vercel answered 500 ("Page changed from
// static to dynamic at runtime … reason: headers") instead of 404. Proven with probe routes in
// Nov 2026: a server component here failed, a client component translating through the
// NextIntlClientProvider of the locale layout worked.
//
// So the content is a client component (it gets locale and messages from that provider) and
// the title is static; the content sets the localized tab title itself.
export const metadata: Metadata = { title: "404" };

export default function NotFound() {
  return <NotFoundContent />;
}
