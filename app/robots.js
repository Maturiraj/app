// Privatne stranice nisu ovdje zabranjene: tražilica mora moći pročitati njihov
// X-Robots-Tag: noindex (next.config.mjs).
export default function robots() {
  return {
    rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    sitemap: 'https://maturiraj.hr/sitemap.xml',
  }
}
