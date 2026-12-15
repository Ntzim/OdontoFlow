import type { NextConfig } from "next";

// Cache Components desligado de propósito: quase todas as telas dependem da sessão
// e de dados de saúde por usuário, então renderizamos tudo dinamicamente no servidor.
const dev = process.env.NODE_ENV === "development";
// O Next e o script de tema usam trechos embutidos, daí o 'unsafe-inline'; nada é carregado de fora.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${dev ? " ws:" : ""}`,
  "frame-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // Logo e assinatura vão por Server Action; exames (até 30 MB) vão pela rota /api/arquivos.
    serverActions: { bodySizeLimit: "8mb" },
    proxyClientMaxBodySize: "32mb",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Arquivos da API (PDF, imagens) ficam com uma regra própria: object-src 'none' pode travar o leitor de PDF do navegador
      { source: "/((?!api/).*)", headers: [{ key: "Content-Security-Policy", value: csp }] },
      { source: "/api/:path*", headers: [{ key: "Content-Security-Policy", value: "default-src 'self' 'unsafe-inline' data: blob:; script-src 'none'; frame-ancestors 'self'" }] },
    ];
  },
};

export default nextConfig;
