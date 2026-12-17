import path from 'node:path';
import type { NextConfig } from 'next';

const epsonApiServerUrl = (
  process.env.EPSON_API_SERVER_URL || 'http://localhost:3000'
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
