import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Nobody may show our pages inside their own site (click traps on the bet buttons).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
  // Club crests: fetched, shrunk and cached by our server, so visitors never contact the source.
  images: {
    remotePatterns: [{ protocol: "https", hostname: "crests.football-data.org", pathname: "/*.png", search: "" }],
    minimumCacheTTL: 31 * 24 * 3600,
  },
  // The Base Account SDK's Node entry pulls in Coinbase's CDP SDK, which lazy-imports optional
  // packages we don't use. Loading them from node_modules at runtime avoids bundling those imports.
  serverExternalPackages: ["@base-org/account", "@coinbase/cdp-sdk"],
  // The cache Vercel restores between builds kept serving the CSS of an older globals.css.
  experimental: { turbopackFileSystemCacheForBuild: false },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
