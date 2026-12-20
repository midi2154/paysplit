import path from 'node:path';
import type { NextConfig } from 'next';

// Local dev runs the API as its own process (npm run dev -> API :4000).
// On Vercel there is no second process: the API is served by the route handlers under
// app/api/v1/[...path], app/docs/[[...path]], app/health and app/ready, which import
// @paysplit/api/serverless. Only proxy externally when API_PROXY_TARGET is set, or
// when running locally outside Vercel.
const apiProxyTarget =
  process.env.API_PROXY_TARGET?.trim() || (process.env.VERCEL ? '' : 'http://localhost:4000');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@paysplit/shared'],
  // Monorepo: trace files from the repo root so the API's dist + node_modules are
  // bundled into the serverless function.
  outputFileTracingRoot: path.join(__dirname, '../..'),
  serverExternalPackages: [
    '@node-rs/argon2',
    'pino',
    'postgres',
    'drizzle-orm',
    'nodemailer',
    'pdfkit',
    'fontkit',
    '@fastify/swagger-ui',
  ],
  outputFileTracingIncludes: {
    // Swagger UI static assets are read from disk at runtime by @fastify/swagger-ui.
    '/docs/[[...path]]': [
      '../../node_modules/@fastify/swagger-ui/static/**/*',
      '../../node_modules/@fastify/swagger-ui/static/**/*.*',
    ],
    '/docs': ['../../node_modules/@fastify/swagger-ui/static/**/*'],
  },
  async rewrites() {
    if (!apiProxyTarget) return [];
    return [
      {
        source: '/api/v1/:path*',
        destination: `${apiProxyTarget}/api/v1/:path*`,
      },
      {
        source: '/docs',
        destination: `${apiProxyTarget}/docs`,
      },
      {
        source: '/docs/:path*',
        destination: `${apiProxyTarget}/docs/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
