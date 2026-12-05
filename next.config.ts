import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  outputFileTracingExcludes: {
    "/*": [
      "./ml_service/.venv/**/*",
      "./ml_service/.venv_llm/**/*",
      "./ml_service/models/**/*",
      "./ml_service/datasets/**/*",
    ],
    "next-server": [
      "./ml_service/.venv/**/*",
      "./ml_service/.venv_llm/**/*",
      "./ml_service/models/**/*",
      "./ml_service/datasets/**/*",
    ],
  },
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
