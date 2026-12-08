import type { NextConfig } from "next";

// Static export: the whole app is HTML, JS and CSS served from a CDN, with data
// kept on the device. No server to run or pay for.
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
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
