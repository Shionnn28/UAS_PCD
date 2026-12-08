import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'picsum.photos',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
  output: 'standalone',
  transpilePackages: ['motion'],
  webpack: (config, { dev }) => {
    if (dev) {
      if (process.env.DISABLE_HMR === 'true') {
        config.watchOptions = {
          ignored: /.*/,
        };
      } else {
        config.watchOptions = {
          ...config.watchOptions,
          ignored: [
            '**/.git/**',
            '**/.next/**',
            '**/node_modules/**',
            '**/.playwright-mcp/**',
            '**/.scratch/**',
            '**/backend/**',
            '**/Data/**',
          ],
        };
      }
    }
    return config;
  },
};

export default nextConfig;
