// The open data's page: what the day's published state says of its open files, checked at the border, and
// the addresses of those files in the « donnees-courant » release. Pure: the page and the tests share it.
import type { EtatPublie } from "@/lib/donnees/lecture";

/** The open files of the day, in the order of the page (pipeline/ouvertes.ts writes them; the backup file last). */
export const FICHIERS_OUVERTS = [
  "sovermap-domains.csv",
  "sovermap-domains.json",
  "sovermap-operators.csv",
  "sovermap-operators.json",
  "sovermap-ministries.csv",
  "sovermap-ministries.json",
  "sovermap-countries.csv",
  "sovermap-countries.json",
  "datapackage.json",
  "SHA256SUMS",
  "donnees-courant.tar.gz",
] as const;

export type FichierOuvert = (typeof FICHIERS_OUVERTS)[number];

/** What the files hold, in the order of the page: the same data comes in two formats, CSV and JSON. */
export const CONTENUS = [
  "sovermap-domains",
  "sovermap-operators",
  "sovermap-ministries",
  "sovermap-countries",
  "datapackage.json",
  "SHA256SUMS",
  "donnees-courant.tar.gz",
] as const;
export type Contenu = (typeof CONTENUS)[number];

/** What a file holds, whatever its format. */
export const contenuDe = (fichier: FichierOuvert): Contenu =>
  CONTENUS.find((c) => fichier === c || fichier === `${c}.csv` || fichier === `${c}.json`) ?? "SHA256SUMS";

/** The word of a file's key: « CSV », « JSON », « SHA-256 » or « TAR.GZ ». */
export const formatDuFichier = (fichier: FichierOuvert): string =>
  fichier === "SHA256SUMS" ? "SHA-256" : (/\.(csv|json|tar\.gz)$/.exec(fichier)?.[1] ?? "").toUpperCase();

/** What a file holds: its short name, and what is in it. */
export type NomDeContenu = Readonly<{ nom: string; texte: string }>;

/** « Pays des sièges (CSV). Nombre de domaines par pays du siège retenu »: a file in one line, for llms.txt. */
export function nomDuFichier(fichier: FichierOuvert, noms: Readonly<Record<Contenu, NomDeContenu>>): string {
  const { nom, texte } = noms[contenuDe(fichier)];
  return `${nom} (${formatDuFichier(fichier)}). ${texte}`;
}

/**
 * The project's GitHub organization: the only account a page names, and the one that publishes the data.
 */
export const ORGANISATION = "sovermap";

/**
 * The address of an open file in the release, or null when the data is published by another account than the project's
 * organization (a made-up account of the tests, lib/donnees/lecture.ts, compteDonnees): the files are then listed
 * without links.
 */
export function adresseFichierOuvert(fichier: FichierOuvert, compte: string | undefined): string | null {
  return compte?.trim() === ORGANISATION
    ? `https://github.com/${ORGANISATION}/sovermap/releases/download/donnees-courant/${fichier}`
    : null;
}

export type SourceDatee = { id: string; fiche: number; etat: string; date: string | null };
export type DonneesOuvertes = { date: string; methode: string | null; citer: string | null; sources: SourceDatee[] };

const objet = (v: unknown): Record<string, unknown> | null =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

/** The form of the reference to cite (pipeline/citer.ts, referenceACiter): the one thing a published state's `citer` is. */
export const MOTIF_REFERENCE =
  /^Sovermap, état publié du \d{4}-\d{2}-\d{2}, https:\/\/sovermap\.com\/donnees, Licence Ouverte 2\.0\.$/;

/**
 * The reference to cite, word for word the one of etat.json (pipeline/citer.ts): only when the day's state says it is
 * published, and when it has the reference's form; null otherwise (a day « en préparation » cites nothing).
 */
function citerDe(etat: EtatPublie): string | null {
  const citer = etat.brut["citer"];
  return etat.statut === "publie" && typeof citer === "string" && citer.length <= 300 && MOTIF_REFERENCE.test(citer)
    ? citer
    : null;
}

/**
 * The day's date, the method's version, the reference to cite and the dated sources, from the published etat.json,
 * checked field by field.
 */
export function donneesOuvertesDe(etat: EtatPublie): DonneesOuvertes {
  const regles = objet(objet(etat.brut["versions"])?.["regles"]);
  const methode = regles?.["methode"];
  const sources = Array.isArray(etat.brut["sources"]) ? (etat.brut["sources"] as unknown[]).slice(0, 50) : [];
  return {
    date: etat.date,
    methode: typeof methode === "string" && /^\d{1,3}(\.\d{1,3}){1,2}$/.test(methode) ? methode : null,
    citer: citerDe(etat),
    sources: sources.flatMap((s): SourceDatee[] => {
      const o = objet(s);
      const id = o?.["id"];
      const fiche = o?.["fiche"];
      const e = o?.["etat"];
      const d = o?.["date"];
      if (typeof id !== "string" || !/^[a-z0-9-]{1,40}$/.test(id)) return [];
      if (typeof fiche !== "number" || !Number.isSafeInteger(fiche) || fiche < 1 || fiche > 999) return [];
      return [
        {
          id,
          fiche,
          etat: typeof e === "string" ? e.slice(0, 30) : "",
          date: typeof d === "string" && /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : null,
        },
      ];
    }),
  };
}
