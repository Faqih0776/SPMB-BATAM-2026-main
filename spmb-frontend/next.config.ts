import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,

  // Output mode for Docker deployment
  output: 'standalone',

  // Environment variables yang tersedia di client side
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  },

  // Async imports untuk kode splitting
  async redirects() {
    return [
      {
        source: '/',
        destination: '/home',
        permanent: false,
      },
    ];
  },
};

export default config;
