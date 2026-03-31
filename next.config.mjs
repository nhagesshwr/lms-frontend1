/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          // ── Caching ────────────────────────────────────────────────────────
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Pragma',        value: 'no-cache' },
          { key: 'Expires',       value: '0' },

          // ── Transport security (HTTPS only, 1 year, include subdomains) ───
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },

          // ── Sniffing / framing / XSS ───────────────────────────────────────
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options',        value: 'DENY' },
          { key: 'X-XSS-Protection',       value: '1; mode=block' },

          // ── Referrer ───────────────────────────────────────────────────────
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },

          // ── Permissions ───────────────────────────────────────────────────
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
          },

          // ── Content Security Policy ────────────────────────────────────────
          // Adjust script-src / style-src as needed for any CDN you use.
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval'",   // Next.js requires these
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "img-src 'self' data: blob: https:",                  // allow remote images
              "font-src 'self' data: https://fonts.gstatic.com",   // Google Fonts
              "media-src 'self' blob: https://*.backblazeb2.com https://*.amazonaws.com https://*.cloudfront.net https:", // allow S3/CDN video
              "connect-src 'self' ws: wss: https:",                 // WS + API calls
              "frame-ancestors 'none'",                             // prevent clickjacking
              "base-uri 'self'",
              "form-action 'self'",
            ].join('; '),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
