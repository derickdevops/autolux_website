import type { NextConfig } from 'next';
const config: NextConfig = {
  output: 'standalone', poweredByHeader: false,
  outputFileTracingExcludes: { '*': ['./.qa/**/*', './.env*', './data/**/*', './uploads/**/*', './backups/**/*', './tests/**/*'] },
  outputFileTracingIncludes: { '/api/*': ['./node_modules/.prisma/client/**/*', './node_modules/@img/**/*', './node_modules/better-sqlite3/build/Release/*.node'] },
  serverExternalPackages: ['@prisma/client', '@prisma/adapter-better-sqlite3', 'better-sqlite3'],
  images: { remotePatterns: [{ protocol: 'https', hostname: 'images.unsplash.com' }] },
  async headers() { return [{ source: '/:path*', headers: [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  ] }]; },
};
export default config;
