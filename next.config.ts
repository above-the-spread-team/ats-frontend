import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // The World Cup 2026 section was removed after the tournament; keep old links working.
  async redirects() {
    return [
      { source: "/world-cup/news", destination: "/news", permanent: true },
      { source: "/world-cup/:path*", destination: "/", permanent: true },
      { source: "/en/world-cup/news", destination: "/news", permanent: true },
      { source: "/en/world-cup/:path*", destination: "/", permanent: true },
      {
        source: "/:locale(zh-TW|zh-CN|ja)/world-cup/news",
        destination: "/:locale/news",
        permanent: true,
      },
      {
        source: "/:locale(zh-TW|zh-CN|ja)/world-cup/:path*",
        destination: "/:locale",
        permanent: true,
      },
    ];
  },
  images: {
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    qualities: [50, 75],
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
