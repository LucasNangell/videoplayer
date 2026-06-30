/** @type {import('next').NextConfig} */
const nextConfig = {
  output: process.env.NODE_ENV === "production" ? "standalone" : undefined,
  basePath: process.env.NODE_ENV === "production" ? "/apogee" : undefined,
  transpilePackages: ["video.js"],
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: "http://localhost:4000/api/:path*"
      },
      {
        source: "/thumbnails/:path*",
        destination: "http://localhost:4000/thumbnails/:path*"
      },
      {
        source: "/media/:path*",
        destination: "http://localhost:4000/media/:path*"
      },
      {
        source: "/health",
        destination: "http://localhost:4000/health"
      },
      // Fallback pra garantir que funciona com Nginx proxyando de forma diferente
      {
        source: "/apogee/api/:path*",
        destination: "http://localhost:4000/api/:path*"
      },
      {
        source: "/apogee/health",
        destination: "http://localhost:4000/health"
      }
    ];
  },
};

export default nextConfig;
