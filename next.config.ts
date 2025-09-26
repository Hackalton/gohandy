
import type {NextConfig} from 'next';

const nextConfig: NextConfig = {
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
        port: '',
        pathname: '/**',
      },
      { // Add Firebase Storage
        protocol: 'https',
        hostname: 'firebasestorage.googleapis.com',
        port: '',
        pathname: '/**',
      },
      { // Add iStockPhoto
        protocol: 'https',
        hostname: 'media.istockphoto.com',
        port: '',
        pathname: '/**',
      },
      { // Add Unsplash
        protocol: 'https',
        hostname: 'images.unsplash.com',
        port: '',
        pathname: '/**',
      },
      { // Add Unsplash Plus
        protocol: 'https',
        hostname: 'plus.unsplash.com',
        port: '',
        pathname: '/**',
      }
    ],
  },
  env: {
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: process.env.STRIPE_PUBLISHABLE_KEY,
    // Firebase public env vars (already prefixed with NEXT_PUBLIC_ in .env)
    // No need to list them here again if they are prefixed with NEXT_PUBLIC_ in the .env file,
    // Next.js automatically makes those available to the browser.
    // If they were NOT prefixed in .env, you would list them here like:
    // NEXT_PUBLIC_FIREBASE_API_KEY: process.env.FIREBASE_API_KEY, 
  }
};

export default nextConfig;
