// The properties of a page of the site in each language (plan K): every page is a component of components/pages/,
// which receives its language; its two routes, app/(fr)/… and app/(en)/en/…, give it that and nothing else.
import type { RequetePage } from "@/lib/adresse-propre";
import type { Langue } from "@/lib/i18n/langue";

/** What Next.js gives a page of a fixed address. */
export type PropsRoute = { searchParams: RequetePage };

/** What Next.js gives a page whose last segment is a value (« [cle] », « [slug] », « [domaine] », « [date] »). */
export type PropsRouteA<Cle extends string> = { params: Promise<Record<Cle, string>>; searchParams: RequetePage };

/**
 * What Next.js gives a page prepared at build, for each value of its segment: the value only. A page that reads its query
 * is computed at each visit (tests/pages-preparees.test.ts); a page that does not is made once, from the day's publication.
 */
export type PropsRouteStatique<Cle extends string> = { params: Promise<Record<Cle, string>> };

/** A page's properties: its route's, and its language. */
export type PropsPage = PropsRoute & { langue: Langue };
export type PropsPageA<Cle extends string> = PropsRouteA<Cle> & { langue: Langue };
export type PropsPageStatique<Cle extends string> = PropsRouteStatique<Cle> & { langue: Langue };
