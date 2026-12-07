import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getApiBaseUrl } from "./src/lib/env";

const uiRoot = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/backend/:path*",
        destination: `${getApiBaseUrl()}/:path*`,
      },
    ];
  },
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  turbopack: {
    // Keep the app root inside this repo. The workspace lockfile sits one level up.
    root: uiRoot,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
