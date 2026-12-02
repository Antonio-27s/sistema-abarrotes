import type { NextConfig } from 'next';
const apiUrl = process.env.API_URL ?? 'http://127.0.0.1:3001';
const config: NextConfig = {
  output: 'standalone',
  transpilePackages: ['@abarrotes/contracts', '@abarrotes/ui'],
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }];
  },
};
export default config;
