import { radiographieALIndex } from "@/lib/a-l-index";
import { lireIndexDomaines } from "@/lib/donnees/domaines";
import { lecteur } from "@/lib/donnees/lecture";
import { LANGUES } from "@/lib/i18n/langue";
import { CACHE_PLANS, plan } from "@/lib/referencement";
import { indexingOpen, origineDuSite } from "@/lib/site";
import { reponseIndisponible } from "@/lib/donnees/indisponible";

// The sitemap of the Radiographies that the index keeps (lib/a-l-index.ts, the rule of the pages themselves), each with
// the day of its last confirmed change (docs/referencement.md). Absent until indexing opens (behind a closed door, the
// door already answers 404); read from the day's index and shared an hour.
// Prepared at build from the day's publication, then served by the CDN until the next one.
export const dynamic = "force-static";

const ABSENT = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(): Promise<Response> {
  if (!indexingOpen()) return ABSENT();
  const etat = await lecteur.etat();
  if (etat.statut !== "ok") return etat.statut === "indisponible" ? reponseIndisponible() : ABSENT();
  const lu = await lecteur.fichier("index/domaines.json");
  const domaines = lu.statut === "ok" ? lireIndexDomaines(lu.donnees) : null;
  if (domaines === null) return reponseIndisponible();
  const adresses = domaines.flatMap((d) => {
    const langues = LANGUES.filter((langue) => radiographieALIndex(langue, d.domaine, d.etat));
    if (langues.length === 0) return [];
    return [{ chemin: `/radiographie/${d.domaine}`, langues, ...(d.date === null ? {} : { date: d.date }) }];
  });
  return new Response(plan(origineDuSite(), adresses), {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": CACHE_PLANS },
  });
}
