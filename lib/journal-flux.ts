// The Journal's Atom feed (RFC 4287): one entry per published day, the latest first, with
// what the journal says of it (the initial state, new rules, or its confirmed changes, counted then each in the same
// sentence as the day's page); its address and the day's page. Built from the published days only
// (lib/donnees/journal.ts checks each against its schema), every text escaped for XML. One feed per language (plan K),
// at the journal's address in that language.
import { CHEMIN_FLUX } from "@/lib/entete";
import { parCouche, sansListe, type Jour } from "@/lib/donnees/journal";
import type { IndexSocietes } from "@/lib/donnees/radiographie";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { phraseDuChangement } from "@/lib/journal-phrases";

/** The feed's address in a language (« /en/journal/flux.xml »). */
export const cheminFlux = (langue: Langue): string => chemin(langue, CHEMIN_FLUX);

/** How many days the feed carries (each one a file read). */
export const JOURS_DU_FLUX = 30;

const echapper = (texte: string): string =>
  texte
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");

/** What a day says, as the journal's pages say it; `preuves`: what the proofs made of the home page's figure that day. */
function resume(jour: Jour, societes: IndexSocietes, preuves: string | undefined, langue: Langue): string {
  const t = dictionnaire(langue).journal;
  const raison = sansListe(jour);
  const chiffre = preuves === undefined ? [] : [preuves];
  if (raison !== null) return [t[raison], ...chiffre].join("\n");
  const compte = `${t.changements(jour.changements.length, formats(langue).nombre(jour.changements.length))}.`;
  const phrases = parCouche(jour.changements).flatMap(([, liste]) =>
    liste.map((c) => `${t.phrase.precise(c.domaine, phraseDuChangement(c, societes, langue))}.`),
  );
  return [compte, ...(jour.reglesChangees ? [t.seulsCertains] : []), ...chiffre, ...phrases].join("\n");
}

export function fluxAtom(
  origine: string,
  jours: readonly Jour[],
  langue: Langue = "fr",
  societes: IndexSocietes = new Map(),
  preuves: ReadonlyMap<string, string> = new Map(),
): string {
  const t = dictionnaire(langue).journal;
  const { dateDite } = formats(langue);
  const flux = cheminFlux(langue);
  const tries = [...jours].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, JOURS_DU_FLUX);
  const derniere = tries[0]?.date ?? "1970-01-01";
  const entrees = tries.flatMap((jour) => {
    const adresse = echapper(`${origine}${chemin(langue, `/journal/${jour.date}`)}`);
    return [
      "  <entry>",
      `    <id>${adresse}</id>`,
      `    <title>${echapper(t.titreJour(dateDite(jour.date)))}</title>`,
      `    <updated>${jour.date}T00:00:00Z</updated>`,
      `    <link rel="alternate" type="text/html" href="${adresse}"/>`,
      `    <summary>${echapper(resume(jour, societes, preuves.get(jour.date), langue))}</summary>`,
      "  </entry>",
    ];
  });
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    `<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="${langue}">`,
    `  <id>${echapper(origine + flux)}</id>`,
    `  <title>${echapper(t.flux.titre)}</title>`,
    `  <subtitle>${echapper(t.description)}</subtitle>`,
    `  <updated>${derniere}T00:00:00Z</updated>`,
    `  <link rel="self" type="application/atom+xml" href="${echapper(origine + flux)}"/>`,
    `  <link rel="alternate" type="text/html" href="${echapper(`${origine}${chemin(langue, "/journal")}`)}"/>`,
    `  <author><name>${echapper(t.flux.auteur)}</name></author>`,
    ...entrees,
    "</feed>",
    "",
  ].join("\n");
}
