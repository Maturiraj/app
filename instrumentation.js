/** Kvarovi koje rute i stranice nisu same obradile. Sprema se samo očišćen opis. */
export async function onRequestError(error, _request, context) {
  const { recordServerError } = await import('@/lib/analytics/recordError')
  await recordServerError(error, context.routePath)
}
