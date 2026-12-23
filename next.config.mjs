// Safe defaults for every response. There is no CSP yet: the builder runs inline scripts for
// fonts and Next's own bootstrap, so a strict policy needs nonces first.
const base = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];
const headers = [...base, { key: "X-Frame-Options", value: "DENY" }];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  // The Gemini prompt writer reads its reference prompts from disk (lib/prompt-gemini.ts).
  outputFileTracingIncludes: { "/api/prompt": ["./prompts/examples/*.md"] },
  async headers() {
    return [
      { source: "/(.*)", headers },
      // The runtime loads inside the sandboxed preview frame (no same origin).
      { source: "/engine/:path*", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] },
      // The scroll film decodes its library clips from their bytes, inside that same frame.
      { source: "/films/:path*", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] },
    ];
  },
};
export default nextConfig;
