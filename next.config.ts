import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    localPatterns: [{ pathname: "/images/movies/*", search: "" }],
  },
};

export default nextConfig;
