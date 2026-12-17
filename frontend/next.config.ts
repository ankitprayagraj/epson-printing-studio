import path from 'node:path';
import type { NextConfig } from 'next';

const epsonApiServerUrl = (
  process.env.EPSON_API_SERVER_URL || 'https://epson-printing-studio.onrender.com'
).replace(/\/+$/, '');

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.resolve(import.meta.dirname),
  async rewrites() {
    return [
      {
        source: '/api/epson/:path*',
        destination: `${epsonApiServerUrl}/api/:path*`
      }
    ];
  }
};

export default nextConfig;
