import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // The World Cup 2026 section was removed after the tournament; keep old links working.
  // Sources must not overlap: on Vercel a catch-all rule won over the more specific
  // "/world-cup/news" one when both had a locale param.
  async redirects() {
    const pages = ":page(prediction|ranking|teams)?";
    const lang = ":lang(zh-TW|zh-CN|ja)";
    return [
      { source: "/world-cup/news", destination: "/news", permanent: true },
      { source: "/en/world-cup/news", destination: "/news", permanent: true },
      { source: `/${lang}/world-cup/news`, destination: "/:lang/news", permanent: true },
      { source: `/world-cup/${pages}`, destination: "/", permanent: true },
      { source: `/en/world-cup/${pages}`, destination: "/", permanent: true },
      { source: `/${lang}/world-cup/${pages}`, destination: "/:lang", permanent: true },
    ];
  },
  images: {
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    qualities: [50, 75],
    // Club / league crests and avatars sit at stable URLs. With the default (60s) the
    // optimizer re-fetched and re-encoded each of them once a minute per size.
    minimumCacheTTL: 60 * 60 * 24 * 31,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "media.api-sports.io",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "i.pravatar.cc",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "api.dicebear.com",
        port: "",
        pathname: "/**",
      },
    ],
  },
};

export default withNextIntl(nextConfig);
