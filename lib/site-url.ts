/** Endereço público. Na Vercel vem do próprio ambiente; no computador, localhost. */
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const siteUrl = new URL(process.env.SITE_URL ?? (host ? `https://${host}` : "http://localhost:3000"));
