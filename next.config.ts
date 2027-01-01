import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Allow the dev server to be opened via localhost, 127.0.0.1 (tests) and LAN IP (phone).
  allowedDevOrigins: ['localhost', '127.0.0.1', '192.168.1.6'],
};

export default nextConfig;
