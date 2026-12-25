import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

/**
 * Política fixa para o site inteiro, sem nonce, para as páginas continuarem estáticas na borda.
 * O 'unsafe-inline' de script só existe porque o Next embute os dados da página no HTML;
 * `scripts/csp-hashes.mjs` fecha essa brecha com uma segunda política, por hash, em cada página.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  `style-src 'self'${isDev ? " 'unsafe-inline'" : ""}`,
  "style-src-attr 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self'${isDev ? " ws:" : ""}`,
  "worker-src 'self' blob:",
  "media-src 'none'",
  "object-src 'none'",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=()",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // As regras do projeto moram em um lugar só; sem isto, o `next dev` recria um AGENTS.md a cada partida.
  agentRules: false,
  // Cada idioma tem o seu layout raiz, então a página de endereço inexistente é um documento à parte.
  experimental: { agentUpgrade: false, globalNotFound: true },
  images: { formats: ["image/avif", "image/webp"], qualities: [75, 82] },
  turbopack: { root: import.meta.dirname },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
