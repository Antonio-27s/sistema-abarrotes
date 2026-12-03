import type { NextConfig } from 'next';

const isVercel = process.env.VERCEL === '1';
const apiUrl = (process.env.API_URL ?? 'http://127.0.0.1:3001').replace(/\/$/, '');

if (isVercel && !process.env.API_URL) {
  throw new Error(
    'API_URL es obligatorio en Vercel. Define la URL pública de la API, por ejemplo https://api.midominio.com',
  );
}

const config: NextConfig = {
  // El Dockerfile usa la salida standalone; Vercel genera su propio formato.
  output: isVercel ? undefined : 'standalone',
  transpilePackages: ['@abarrotes/contracts', '@abarrotes/ui'],
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }];
  },
};

export default config;
