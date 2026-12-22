/** @type {import('next').NextConfig} */
const nextConfig = {
  // Keep dev and production artifacts separate so a build cannot invalidate
  // a running local preview's CSS manifest.
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: "https://vaxinsight-api.onrender.com/api/v1/:path*" }];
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
