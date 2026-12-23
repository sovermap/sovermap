// The search's index (D.2, R4), for its route in each language (app/(fr)/recherche/index.json, its English twin under
// /en): prepared at build from the day's publication and served by the CDN until the next one, loaded whole by the
// browser at the search's first use. The route checks the door and its address first; this module reads. The English
// index names the countries in English and lists only the domains of the « État » perimeter, the ones that have an
// English Radiographie (plan K): about 1,900 rather than 34,000.
import "server-only";
import type { Langue } from "@/lib/i18n/langue";
import { nomAffiche } from "@/lib/i18n/noms";
import type { Entree } from "@/lib/recherche";
import { lireIndexDomaines } from "./domaines";
import { lecteur } from "./lecture";
import { lireMinisteres } from "./ministeres";
import { natureDe } from "./nature";
import { lireIndexPays, slugDuCode } from "./pays";
import { lireIndexSocietes, nomPays } from "./radiographie";
import { lireDomainesSociete } from "./societes";
import { reponseIndisponible } from "@/lib/donnees/indisponible";

const ABSENT = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

/** index/domaines.json, checked (lib/donnees/domaines.ts): every registered domain, with 1 for the « État » perimeter. */
function lireDomaines(valeur: unknown): [string, 0 | 1][] | null {
  return lireIndexDomaines(valeur)?.map((d): [string, 0 | 1] => [d.domaine, d.etat ? 1 : 0]) ?? null;
}

/** The answer of the search's index route in a language, once the door and the address are checked. */
export async function indexDeRecherche(langue: Langue): Promise<Response> {
  const etat = await lecteur.etat();
  if (etat.statut !== "ok") return etat.statut === "indisponible" ? reponseIndisponible() : ABSENT();
  const [luDomaines, luSocietes, luMinisteres, luPays] = await Promise.all([
    lecteur.fichier("index/domaines.json"),
    lecteur.fichier("index/exploitants.json"),
    lecteur.fichier("index/ministeres.json"),
    lecteur.fichier("index/pays.json"),
  ]);
  const societes = luSocietes.statut === "ok" ? lireIndexSocietes(luSocietes.donnees) : null;
  const ministeres = luMinisteres.statut === "ok" ? lireMinisteres(luMinisteres.donnees) : null;
  const pays = luPays.statut === "ok" ? lireIndexPays(luPays.donnees) : null;
  if (societes === null || ministeres === null || pays === null) return reponseIndisponible();
  // Every registered domain from the index; before it was published (until 23/11/2026), the domains the companies'
  // lists give, « État » when the perimeter's exact reasons say so (.gouv.fr, a ministry of the Référentiel). An index
  // published but unreadable is an error, never a smaller index kept 6 hours.
  if (luDomaines.statut !== "ok" && luDomaines.statut !== "absent") return reponseIndisponible();
  let domaines = luDomaines.statut === "ok" ? lireDomaines(luDomaines.donnees) : null;
  if (luDomaines.statut === "ok" && domaines === null) return reponseIndisponible();
  if (domaines === null) {
    const desMinisteres = new Set(ministeres.flatMap((m) => m.domaines));
    const listes = await Promise.all(
      [...societes.keys()].map((cle) => lecteur.fichier(`index/exploitants/${cle}.json`)),
    );
    if (listes.some((lu) => lu.statut !== "ok" && lu.statut !== "absent")) return reponseIndisponible();
    const parSociete = listes.map((lu, i) =>
      lu.statut === "ok" ? lireDomainesSociete(lu.donnees, [...societes.keys()][i] ?? "") : [],
    );
    if (parSociete.some((l) => l === null)) return reponseIndisponible();
    const tous = new Set(parSociete.flatMap((l) => l ?? []));
    for (const d of desMinisteres) tous.add(d);
    domaines = [...tous].sort().map((d) => [d, d.endsWith(".gouv.fr") || desMinisteres.has(d) ? 1 : 0]);
  }
  const entrees: Entree[] = [
    ...ministeres.map((m): Entree => ["m", m.nom, m.slug]),
    // A public body comes with its nature, never as a company. The statement published with a subsidiary is the one of the
    // head of its chain: La Poste is not a public body because the Caisse des dépôts, which owns it, is one.
    ...[...societes].map(([cle, s]): Entree => {
      const nature = s.mere === cle ? natureDe(s.controle) : null;
      const nom = nomAffiche(s.nom, langue);
      return nature === null ? ["s", nom, cle] : ["s", nom, cle, nature];
    }),
    ...[...pays.keys()].flatMap((code): Entree[] => {
      const nom = nomPays(code, langue);
      const slug = slugDuCode(code);
      return nom === null || slug === null ? [] : [["p", nom, slug]];
    }),
    ...domaines.flatMap(([d, e]): Entree[] => (langue === "fr" || e === 1 ? [["d", d, e]] : [])),
  ];
  // Shared 6 hours by the CDN (the data change once a day): about 750 KB rendered at most 4 times a day and a region,
  // rather than 24 (plan § 11, D.4: the Fast Origin Transfer is the tightest quota).
  return Response.json(
    { date: etat.donnees.date, entrees },
    { headers: { "Cache-Control": "public, max-age=0, s-maxage=21600, stale-while-revalidate=86400" } },
  );
}
