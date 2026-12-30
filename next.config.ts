import type { NextConfig } from "next";

// protecție în browser: site-ul nu poate fi afișat în pagina altcuiva, iar adresele interne nu se trimit mai departe
const config: NextConfig = {
  headers: async () => [{
    source: "/:path*",
    headers: [
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "geolocation=(), microphone=(), camera=()" },
    ],
  }],
};
export default config;
