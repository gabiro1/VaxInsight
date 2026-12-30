/** @type {import('next').NextConfig} */
const nextConfig = {
  // Keep dev and production artifacts separate so a build cannot invalidate
  // a running local preview's CSS manifest.
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
  compress: true,
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "Content-Security-Policy", value: "frame-src 'none'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'" },
      { key: "Referrer-Policy", value: "no-referrer" },
    ] }, ...["fonts", "images", "downloads"].map(folder => ({
      source: "/" + folder + "/:path*",
      headers: [
        { key: "Cache-Control", value: "public, max-age=3600" },
        { key: "Vercel-CDN-Cache-Control", value: "public, s-maxage=86400, stale-while-revalidate=3600" },
      ],
    }))];
  },
  async rewrites() {
    const base = process.env.API_PROXY_URL || (process.env.NODE_ENV === "development" ? "http://127.0.0.1:8000/api/v1" : "");
    if (!base) return [];
    const url = new URL(base);
    if (process.env.NODE_ENV === "production" && url.protocol !== "https:") throw new Error("HTTPS API proxy required");
    return [{ source: "/api/v1/:path*", destination: base.replace(/\/$/, "") + "/:path*" }];
  },
  images: {
    unoptimized: true,
  },
  // Keep CI and restricted Windows environments from spawning more page
  // workers than the host can provide during static generation.
  experimental: {
    cpus: 1,
  },
};

export default nextConfig;
