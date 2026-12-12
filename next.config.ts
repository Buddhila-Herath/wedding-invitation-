import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

// This computer’s own addresses, so the dev server works on loopback and the local network.
const ownAddresses = Object.values(networkInterfaces())
  .flatMap((addresses) => addresses ?? [])
  .filter((address) => address.family === "IPv4")
  .map((address) => address.address);
const extraHosts = process.env.DEV_ALLOWED_ORIGINS?.split(",").map((host) => host.trim()).filter(Boolean) ?? [];

const nextConfig: NextConfig = {
  // Do not announce the framework in every response.
  poweredByHeader: false,
  // Add more with DEV_ALLOWED_ORIGINS (comma separated). Used only by `next dev`.
  allowedDevOrigins: [...ownAddresses, ...extraHosts],
  experimental: {
    agentFeedback: false,
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        // Private invitation links must not leak to other sites through the Referer header.
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        // Browsers only use this over https, so it is harmless on localhost.
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        // Keeps this site’s windows separate from any other site that opens it.
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
      ],
    },
    {
      // The service worker must always be checked for updates, never served stale.
      source: "/sw.js",
      headers: [
        { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        { key: "Content-Type", value: "application/javascript; charset=utf-8" },
      ],
    },
    {
      // Pages whose address is itself a secret: never sent as a Referer, never indexed, never cached.
      source: "/:area(invite|couple)/:path*",
      headers: [
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        { key: "Cache-Control", value: "private, no-store" },
      ],
    },
    {
      // Sign-in, admin and couple data must never sit in a shared or browser cache.
      source: "/api/:area(auth|admin|couple|couple-auth|account|invitations|push|realtime)/:path*",
      headers: [{ key: "Cache-Control", value: "private, no-store" }],
    }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },

  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
};

export default nextConfig;
