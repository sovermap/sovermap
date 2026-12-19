// The Radiographie of a domain prepared at build (one that ends in « .gouv.fr ») in its Expert view (address
// « /radiographie/<domaine>?mode=expert »): the one view that depends on the query, which the page prepared at build does
// not read. The routing sends the address here (lib/vues.ts: a rewrite that reads the key « mode », never the page); the
// page is computed at its first visit after a publication and kept by the CDN until the next one (lib/cache.ts). Any other
// domain answers its Expert view itself (components/pages/Radiographie.tsx). Its content, its metadata and its canonical
// address are the Radiographie's.
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { adressePropre } from "@/lib/adresse-propre";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { domaineDe, metadonneesDuDomaine, REGLES, rendreRadiographie } from "./Radiographie";
import type { PropsPageA, PropsRouteA } from "./proprietes";

export async function metadonneesRadiographieVue(
  langue: Langue,
  { params, searchParams }: PropsRouteA<"domaine">,
): Promise<Metadata> {
  const brut = (await params).domaine;
  const domaine = domaineDe(brut);
  // An address that is not clean answers a 308 (the page, G.9): nothing is read for it.
  if (domaine === null || brut !== domaine) return {};
  const { propre, valeurs } = adressePropre(chemin(langue, `/radiographie/${domaine}`), await searchParams, REGLES);
  if (!propre || valeurs["mode"] === undefined) return {};
  return metadonneesDuDomaine(langue, domaine);
}

export async function PageRadiographieVue({ langue, params, searchParams }: PropsPageA<"domaine">) {
  const brut = (await params).domaine;
  const domaine = domaineDe(brut);
  if (domaine === null) notFound();
  // One address per domain and view (G.9): the domain in lower case, then « mode=expert ». Any other, and this page's own
  // address without the key, answers a 308 to the clean address of the page before any read (the simple view, prepared
  // at build, when there is no key): each would be a new entry of the CDN.
  const { adresse, propre, valeurs } = adressePropre(
    chemin(langue, `/radiographie/${domaine}`),
    await searchParams,
    REGLES,
  );
  if (brut !== domaine || !propre || valeurs["mode"] === undefined) permanentRedirect(adresse);
  return rendreRadiographie({ langue, domaine, mode: "expert" });
}
