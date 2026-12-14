import { enConstruction } from "@/lib/site";

// The day's data could not be read: GitHub down or limiting, and no copy of the day before in the caches.
/**
 * The page then answers an error (5xx), which Vercel's CDN never keeps, rather than a page « unavailable » it would
 * keep an hour or a day (lib/cache.ts, D.4); app/(fr)/error.tsx shows the message, and the next visit reads again.
 */
export function indisponible(): never {
  throw new Error("Sovermap : données indisponibles");
}

/**
 * The same for a route of its own (a feed, an index, a sitemap): 503, never kept; while the pages are prepared, the build
 * stops instead, so that an answer « unavailable » is never frozen until the next publication (chantier 7, B.1).
 */
export function reponseIndisponible(): Response {
  if (enConstruction()) indisponible();
  return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } });
}
