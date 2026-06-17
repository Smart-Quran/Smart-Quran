/** @type {import('next').NextConfig} */

const securityHeaders = [
  { key: 'X-DNS-Prefetch-Control',  value: 'on' },
  { key: 'X-XSS-Protection',        value: '1; mode=block' },
  { key: 'X-Frame-Options',         value: 'DENY' },
  { key: 'X-Content-Type-Options',  value: 'nosniff' },
  { key: 'Referrer-Policy',         value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy',      value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig = {
  output: 'standalone',

  async headers() {
    return [{ source: '/(.*)', headers: securityHeaders }];
  },

  // Suppress the "missing env var" warning for NEXT_PUBLIC_* at build time
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || '',
    NEXT_PUBLIC_TELEGRAM_BOT_USERNAME: process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || '',
  },

  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'cdn.qurancdn.com' },
      { protocol: 'https', hostname: 'verses.quran.com' },
    ],
  },

  // Silence known harmless warnings
  logging: {
    fetches: { fullUrl: false },
  },
};

module.exports = nextConfig;
