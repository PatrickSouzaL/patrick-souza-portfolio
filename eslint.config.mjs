import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const config = [
  ...nextVitals,
  ...nextTypescript,
  // O `<head>` de `SiteDocument` é o da raiz do App Router. A regra só vale para o Pages Router, que não existe aqui.
  { files: ["components/site-document.tsx"], rules: { "@next/next/no-head-element": "off" } },
  { ignores: [".next/**", "node_modules/**", "inbox/**", "assets/**", "next-env.d.ts", "test-results/**", "playwright-report/**"] },
];

export default config;
