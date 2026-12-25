// The attributions of the sources (docs/sources.md, « Attributions à afficher sur la page Données »), each with
// the real date of what the day's state was made from: the day's downloads and the dated copies, from etat.json; the
// countries and the companies, from the referentials the site is built with. Files or readings of several days give
// their period. A source whose date is not given is left out, never dated wrong. Pure.
import { donneesOuvertes as anglais } from "@/lib/i18n/en-donnees";
import { formats } from "@/lib/i18n/format";
import { donneesOuvertes as francais } from "@/lib/i18n/fr-donnees";
import type { Langue } from "@/lib/i18n/langue";
import pays from "@/referentiels/pays.json";
import societes from "@/referentiels/societes.json";
import { periodeDite } from "./demarches";
import type { EtatPublie } from "./lecture";

export type Attributions = { exigees: string[]; courtoisie: string[] };

const objet = (v: unknown): Record<string, unknown> | null =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
/** « 2026-11-21 » from a day, an ISO time or a PSL version (« 2026-11-19_08-30-20_UTC »), or null. */
const jour = (v: unknown): string | null =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}(?:$|[T_])/.test(v) ? v.slice(0, 10) : null;
const presente = (v: string | null): v is string => v !== null;

/** « du 21 novembre 2026 », or « du 20 novembre 2026 au 21 novembre 2026 », from some days, in a language; null without any. */
function periode(jours: readonly (string | null)[], langue: Langue): string | null {
  const tries = jours.filter(presente).sort();
  const premier = tries[0];
  const dernier = tries.at(-1);
  if (premier === undefined || dernier === undefined) return null;
  const { dateDite: date } = formats(langue);
  return (langue === "en" ? anglais : francais).attributions.periode(date(premier), date(dernier));
}

/** The days the companies' table read a producer's records, among its sources whose title starts with its name. */
function lectures(producteur: string): (string | null)[] {
  const lus: (string | null)[] = [];
  for (const s of Object.values(societes.societes)) {
    for (const source of [...s.sources, ...("sources_mere" in s ? s.sources_mere : [])]) {
      if (source.titre.startsWith(`${producteur} :`)) lus.push(jour(source.lu_le));
    }
  }
  return lus;
}

/** The days the companies' table read a producer's records, by the producer each of its sources names. */
function lues(producteur: string): (string | null)[] {
  const lus: (string | null)[] = [];
  for (const s of Object.values(societes.societes)) {
    for (const source of [...s.sources, ...("sources_mere" in s ? s.sources_mere : [])]) {
      if (source.producteur === producteur) lus.push(jour(source.lu_le));
    }
  }
  return lus;
}

/** The days the companies' table read the public decisions and the accounts published in the Journal officiel. */
function decisions(): (string | null)[] {
  const hotes = ["www.autoritedelaconcurrence.fr", "www.arcep.fr", "www.cnil.fr", "www.journal-officiel.gouv.fr"];
  return Object.values(societes.societes).flatMap((s) =>
    [...s.sources, ...("sources_mere" in s ? s.sources_mere : [])]
      .filter((x) => hotes.includes(new URL(x.url).host))
      .map((x) => jour(x.lu_le)),
  );
}

/** Whether the companies' table cites a source at this host. */
const citeHote = (hote: string): boolean =>
  Object.values(societes.societes).some((s) => s.sources.some((x) => new URL(x.url).host === hote));

/** The dates of the AMF's documents the companies' table cites: the date in each file's name. */
function documentsAmf(): (string | null)[] {
  const dates: (string | null)[] = [];
  for (const s of Object.values(societes.societes)) {
    for (const source of [...s.sources, ...("sources_mere" in s ? s.sources_mere : [])]) {
      const m = /\/\/echanges\.dila\.gouv\.fr\/OPENDATA\/AMF\/.*_(\d{4})(\d{2})(\d{2})\.pdf/.exec(source.url);
      if (m !== null) dates.push(`${m[1]}-${m[2]}-${m[3]}`);
    }
  }
  return dates;
}

/**
 * The attributions of the day's state, those the licences or the conditions require first, then by courtesy, in a
 * language: their words and their dates; the sources' own names stay as they are.
 */
export function attributionsDe(
  etat: EtatPublie,
  /** The démarches' edition and its period (index/demarches.json), when their page is published. */
  demarches: { edition: number; periode: string } | null = null,
  langue: Langue = "fr",
): Attributions {
  const t = (langue === "en" ? anglais : francais).attributions;
  const { dateDite: date } = formats(langue);
  const versions = objet(etat.brut["versions"]);
  const regles = objet(versions?.["regles"]);
  const telecharges = new Map<string, string>();
  for (const s of Array.isArray(etat.brut["sources"]) ? (etat.brut["sources"] as unknown[]) : []) {
    const o = objet(s);
    const id = o?.["id"];
    const j = jour(o?.["date"]);
    if (typeof id === "string" && j !== null) telecharges.set(id, j);
  }
  // The DINUM's lists: the copy archived on 11/12/2024, the oldest, and the current list, the latest.
  const listes = (Array.isArray(regles?.["listes"]) ? (regles["listes"] as unknown[]) : [])
    .map(jour)
    .filter(presente)
    .sort();
  // The perimeter's dated copies: « sig:2026-11-01:<print> », « mesr:2026-11-21:<print> ».
  const copies = new Map<string, string>();
  for (const c of Array.isArray(regles?.["perimetre"]) ? (regles["perimetre"] as unknown[]) : []) {
    const m = typeof c === "string" ? /^(sig|mesr):(\d{4}-\d{2}-\d{2}):[0-9a-f]+$/.exec(c) : null;
    if (m?.[1] !== undefined && m[2] !== undefined) copies.set(m[1], m[2]);
  }
  const fichierDila = versions?.["dila"];
  const dila = telecharges.get("dila");
  const ripe = telecharges.get("ripe-organisation");
  const sirene = periode(lectures("Sirene"), langue);
  const rir = periode(
    [...telecharges].filter(([id]) => id.startsWith("rir-")).map(([, j]) => j),
    langue,
  );
  const iptoasn = telecharges.get("iptoasn") ?? jour(regles?.["iptoasn"]);
  const gleif = periode(lectures("GLEIF"), langue);
  const amf = periode(documentsAmf(), langue);
  // The territories: the local directory's state, written by the collection, and the COG, when the day has them.
  const territoires = objet(etat.brut["territoires"]);
  const annuaire = jour(territoires?.["annuaire"]);
  const copieAnnuaire = jour(territoires?.["annuaireCopie"]);
  // INPI's register and the filings read there (fiche 35): its licence asks for the source and the date of its state.
  const inpi = periode(lectures("INPI, registre national des entreprises"), langue);
  // The registers of companies outside Europe (fiches 96 to 98): Australia's licence and Japan's conditions ask for the
  // source, and to say that Sovermap worked on it; the American States' files are in the public domain.
  const asic = periode(lues("asic"), langue);
  const japon = periode(lues("impots-japon"), langue);
  // The decisions of French authorities and the accounts of the Journal officiel (fiches 71 to 73, 99).
  const lesDecisions = periode(decisions(), langue);
  const etatsUnis = citeHote("data.colorado.gov") && citeHote("data.texas.gov");
  // BANATIC's file, the one the referential cites (docs/sources.md, fiche 10).
  const banatic = lectures("DGCL, BANATIC (fichier du 27/01/2025)").length > 0;
  // IPtoASN and GLEIF are named when the day used them; no licence dates them.
  const psl = jour(regles?.["psl"]);
  const premiere = listes[0];
  const courante = listes.length > 1 ? listes.at(-1) : undefined;
  const sig = copies.get("sig");
  const mesr = copies.get("mesr");
  return {
    exigees: [
      premiere === undefined ? null : t.dinumArchive(date(premiere)),
      courante === undefined ? null : t.dinum(date(courante)),
      typeof fichierDila === "string" && /^dila_refOrga_admin_Etat_fr_\d{8}\.json$/.test(fichierDila) && dila
        ? t.dila(fichierDila, date(dila))
        : null,
      sig === undefined ? null : t.sig(date(sig)),
      mesr === undefined ? null : t.mesr(date(mesr)),
      demarches === null ? null : t.observatoire(String(demarches.edition), periodeDite(demarches.periode, langue)),
      annuaire === null ? null : t.annuaire(date(annuaire), copieAnnuaire === null ? null : date(copieAnnuaire)),
      territoires === null ? null : t.cog,
      sirene === null ? null : t.sirene(sirene),
      ripe === undefined ? null : t.ripe(date(ripe)),
      t.ue,
      t.ueCcBy(pays.version.slice(0, 4)),
      amf === null ? null : t.amf(amf),
      lesDecisions === null ? null : t.decisions(lesDecisions),
      banatic ? t.banatic(date("2025-01-27")) : null,
      inpi === null ? null : t.inpi(inpi),
      asic === null ? null : t.asic(asic),
      japon === null ? null : t.japon(japon),
    ].filter(presente),
    courtoisie: [
      rir === null ? null : t.rir(rir),
      territoires === null || !telecharges.has("communes-siren") ? null : t.decoupage,
      iptoasn === null ? null : t.iptoasn,
      gleif === null ? null : t.gleif,
      etatsUnis ? t.etatsUnis : null,
      t.naturalEarth,
      psl === null ? null : t.psl(date(psl)),
      t.cellar,
    ].filter(presente),
  };
}
