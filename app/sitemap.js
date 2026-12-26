const BASE = 'https://maturiraj.hr'

// Samo javne stranice koje se mogu otvoriti bez prijave.
export const PUBLIC_PATHS = [
  '/', '/skripte', '/termini', '/kalkulator', '/prijemni', '/plan-ucenja', '/formule', '/pretplata',
]

export default function sitemap() {
  return PUBLIC_PATHS.map((path) => ({ url: `${BASE}${path}` }))
}
