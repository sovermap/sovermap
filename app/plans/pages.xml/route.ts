import { societeALIndex, territoireALIndex } from "@/lib/a-l-index";
import { lireIndexDemarches } from "@/lib/donnees/demarches";
import { lecteur } from "@/lib/donnees/lecture";
import { PAGES_DE_TEXTE } from "@/lib/i18n/fr-textes";
import { lireMinisteres } from "@/lib/donnees/ministeres";
import { lireIndexPays, slugDuCode } from "@/lib/donnees/pays";
import { domainesDeLEtat } from "@/lib/donnees/perimetre";
import { lireIndexSocietes } from "@/lib/donnees/radiographie";
import { lireDomainesSociete } from "@/lib/donnees/societes";
import { adresseDepartement, adresseRegion, lireIndexTerritoires } from "@/lib/donnees/territoires";
import { LANGUES } from "@/lib/i18n/langue";
import { type AdressePlan, CACHE_PLANS, plan } from "@/lib/referencement";
import { indexingOpen, origineDuSite } from "@/lib/site";
import { reponseIndisponible } from "@/lib/donnees/indisponible";

// The sitemap of the site's pages (D.7): the Atlas, the lists, every ministry, the companies that count, the countries
// that serve at least one domain, the régions and the départements; never a page that the index does not keep
// (lib/a-l-index.ts, the rule of the pages themselves; docs/referencement.md). Each in the languages it is offered in,
// with their alternates (plan K). Absent until indexing opens (behind a closed door, the door already answers 404); read
// from the day's data and shared an hour.
// Prepared at build from the day's publication, then served by the CDN until the next one.
export const dynamic = "force-static";

const ABSENT = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(): Promise<Response> {
  if (!indexingOpen()) return ABSENT();
  const etat = await lecteur.etat();
  if (etat.statut !== "ok") return etat.statut === "indisponible" ? reponseIndisponible() : ABSENT();
  const [luMinisteres, luSocietes, luPays, luTerritoires, luDemarches] = await Promise.all([
    lecteur.fichier("index/ministeres.json"),
    lecteur.fichier("index/exploitants.json"),
    lecteur.fichier("index/pays.json"),
    lecteur.fichier("index/territoires.json"),
    lecteur.fichier("index/demarches.json"),
  ]);
  const ministeres = luMinisteres.statut === "ok" ? lireMinisteres(luMinisteres.donnees) : null;
  const societes = luSocietes.statut === "ok" ? lireIndexSocietes(luSocietes.donnees) : null;
  const pays = luPays.statut === "ok" ? lireIndexPays(luPays.donnees) : null;
  if (ministeres === null || societes === null || pays === null) return reponseIndisponible();
  // The companies that count, by the same count as their own page.
  const deLEtat = await domainesDeLEtat();
  const gardees = await Promise.all(
    [...societes].map(async ([cle, s]) => {
      const lu = await lecteur.fichier(`index/exploitants/${cle}.json`);
      const servis = lu.statut === "ok" ? lireDomainesSociete(lu.donnees, cle) : null;
      if (servis === null) return null;
      const etat = deLEtat === "indisponible" ? null : servis.filter((d) => deLEtat.has(d)).length;
      return societeALIndex({ domaines: s.domaines, etat }) ? [cle] : [];
    }),
  );
  if (gardees.some((g) => g === null)) return reponseIndisponible();
  // The territories (D.2), once their index is published: the map, the régions and the départements (the communes'
  // and groups' pages stay out of the indexes, D.7). An index published but unreadable is an error.
  if (luTerritoires.statut !== "ok" && luTerritoires.statut !== "absent") return reponseIndisponible();
  const territoires = luTerritoires.statut === "ok" ? lireIndexTerritoires(luTerritoires.donnees) : null;
  if (luTerritoires.statut === "ok" && territoires === null) return reponseIndisponible();
  // The démarches' page, once their index is published (C.8, D.2); an index published but unreadable, or that does not
  // read as one, is an error: never a page in the plan that answers an error.
  if (luDemarches.statut !== "ok" && luDemarches.statut !== "absent") return reponseIndisponible();
  if (luDemarches.statut === "ok" && lireIndexDemarches(luDemarches.donnees) === null) return reponseIndisponible();
  const adresses: AdressePlan[] = [
    { chemin: "/" },
    { chemin: "/ministeres" },
    ...(luDemarches.statut === "ok" ? [{ chemin: "/demarches" }] : []),
    ...ministeres.map((m) => ({ chemin: `/ministeres/${m.slug}` })),
    { chemin: "/societes" },
    ...gardees.flatMap((g) => g ?? []).map((cle) => ({ chemin: `/societes/${cle}` })),
    ...[...pays].flatMap(([code, c]) => {
      const slug = slugDuCode(code);
      return slug !== null && c.domaines > 0 ? [{ chemin: `/pays/${slug}` }] : [];
    }),
    ...(territoires === null
      ? []
      : [
          { chemin: "/territoires" },
          ...[
            ...[...territoires.regions.values()].map((r) => adresseRegion(r.code, r.nom)),
            ...[...territoires.departements.values()].map((d) => adresseDepartement(d.code, d.nom)),
          ].map((chemin) => ({ chemin, langues: LANGUES.filter(territoireALIndex) })),
        ]),
    { chemin: "/journal" },
    { chemin: "/qualite" },
    // Its files are replaced at each publication: its own date, the one that its structured data give.
    { chemin: "/donnees", date: etat.donnees.date },
    // Never the legal notices, which name the publisher: out of the indexes (lib/textes.ts).
    // Each with the day of its text's last revision (its French and English versions share it: tests/i18n-parite.test.ts),
    // so that IndexNow sends a text page the evening after it changes, new pages of answers included.
    ...PAGES_DE_TEXTE.filter((p) => p.horsIndex !== true).map((p) => ({ chemin: p.chemin, date: p.revision })),
  ];
  return new Response(plan(origineDuSite(), adresses), {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": CACHE_PLANS },
  });
}
