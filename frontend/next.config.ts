import path from "node:path";
import type { NextConfig } from "next";

const isGitHubPages = process.env.GITHUB_PAGES === "true";
const githubPagesBasePath = process.env.GITHUB_REPOSITORY
  ? `/${process.env.GITHUB_REPOSITORY.split("/").at(-1)}`
  : "/uroo";

// Use a server-side backend origin so browser authentication requests stay same-origin
// and session/CSRF cookies can be proxied by Next.js. Loopback is local-development
// only; production must explicitly configure its backend service origin.
const configuredBackendOrigin = process.env.BACKEND_INTERNAL_URL?.trim().replace(/\/+$/, "");
const backendOrigin = configuredBackendOrigin || (process.env.NODE_ENV !== "production" ? "http://127.0.0.1:8000" : "");

if (!isGitHubPages && process.env.NODE_ENV === "production" && !backendOrigin) {
  throw new Error("BACKEND_INTERNAL_URL must be configured for production deployments.");
}

const nextConfig: NextConfig = {
  // Allow the common loopback URL used during local browser testing as well as localhost.
  allowedDevOrigins: ["127.0.0.1"],
  // DRF endpoints use trailing slashes; preserve them for the same-origin API rewrite.
  skipTrailingSlashRedirect: true,
  cacheComponents: !isGitHubPages,
  partialPrefetching: !isGitHubPages,
  ...(isGitHubPages
    ? {
        output: "export" as const,
        basePath: githubPagesBasePath,
        assetPrefix: `${githubPagesBasePath}/`,
        trailingSlash: true,
        images: { unoptimized: true },
      }
    : {
        async rewrites() {
          return [
            {
              source: "/api/:path*",
              destination: `${backendOrigin}/api/:path*/`,
            },
          ];
        },
      }),
  turbopack: {
    root: path.resolve(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
