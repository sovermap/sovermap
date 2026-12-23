// A company's page when its address carries a query: a view of its list of domains (« ?perimetre=etat », « ?perimetre=autres »)
// or a page of it past the first (« ?page=2 »). Those depend on the query, so they are the pages of a company that are
// not prepared at build: the routing sends the address here (lib/vues.ts: a rewrite that reads the keys « perimetre » and
// « page », never the page), and the page is computed at its first visit after a publication and kept by the CDN until
// the next one (lib/cache.ts). Its content and its <head> are the company's page's (components/pages/Societe.tsx).
import { notFound, permanentRedirect } from "next/navigation";
import { adressePropre } from "@/lib/adresse-propre";
import { estCleSociete, REGLES_SOCIETE } from "@/lib/donnees/societes";
import { chemin } from "@/lib/i18n/langue";
import type { PropsPageA } from "./proprietes";
import { rendreSociete } from "./Societe";

export async function PageSocieteVue({ langue, params, searchParams }: PropsPageA<"cle">) {
  const { cle } = await params;
  if (!estCleSociete(cle)) notFound();
  // Any address that is not clean, and this page's own address without a key, answers a 308 to the clean address of the
  // page (the company's page prepared at build, when there is no key) before any read.
  const { adresse, propre, valeurs } = adressePropre(
    chemin(langue, `/societes/${cle}`),
    await searchParams,
    REGLES_SOCIETE,
  );
  if (!propre || Object.keys(valeurs).length === 0) permanentRedirect(adresse);
  return rendreSociete({ langue, cle, valeurs });
}
