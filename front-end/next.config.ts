import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    domains: ["res.cloudinary.com", "picsum.photos"],
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60,
  },
  compiler: {
    styledComponents: true,
  },
  experimental: {
    optimizePackageImports: [
      "@ant-design/icons",
      "react-icons",
      "lucide-react",
    ],
  },
  compress: true,
  poweredByHeader: false,
};

export default nextConfig;
