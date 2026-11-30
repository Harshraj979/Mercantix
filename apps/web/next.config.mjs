/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@mercantix/contracts', '@mercantix/database'],
  experimental: {
    serverComponentsExternalPackages: ['@prisma/client', 'bcrypt'],
  },
};

export default nextConfig;
