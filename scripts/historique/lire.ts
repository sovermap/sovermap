// Reads the published days (folders of the `donnees` branch) and the referentials, for the replay of the history.
// Nothing is skipped silently: a fragment, a part of a fragment or a record that the day should hold and that is not
// there makes the day incomplete (`JourIncomplet`), and an incomplete day is never replayed.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { ReferentielCdn } from "../../pipeline/cdn";
import type { EnregistrementDomaine, EnregistrementNom } from "../../pipeline/publication";
import { seau } from "../../pipeline/publication";
import {
  type ReferentielAs,
  type ReferentielSocietes,
  type Source,
  validerReferentiels,
  versionAvant,
} from "../../pipeline/societes";
import { marquesLues } from "../../pipeline/relecture";
import { marquesDesRegles } from "./liens-releves";
import type { Referentiels } from "./rejouer";

const lireJson = <T>(fichier: string): T => JSON.parse(readFileSync(fichier, "utf8")) as T;

/** A published day that lacks something it should hold: what is missing, never more than a handful of examples. */
export class JourIncomplet extends Error {
  readonly absents: readonly string[];
  readonly total: number;
  /** What is missing, in words, without the folder. */
  readonly manque: string;
  constructor(
    dossier: string,
    absents: readonly string[],
    manque = `${absents.length} fiche(s) ou fichier(s) absent(s), dont ${absents.slice(0, 3).join(" ; ")}`,
  ) {
    super(`${dossier} : ${manque}`);
    this.manque = manque;
    this.name = "JourIncomplet";
    this.absents = absents.slice(0, 20);
    this.total = absents.length;
  }
}

/** The first tables that name the producer of each source. */
const PREMIERES_TABLES_NOMMEES = [0, 23] as const;

/**
 * The tables as they are, or, for those of the days before the version 0.23 of the companies, with the producer that the
 * collection counted in those days: the host name of the source. A replay has to read a past day the way it was made;
 * a later table without its list is not one of those, and is left to validerReferentiels, which refuses it.
 */
export function avecProducteurs(
  tableAs: ReferentielAs,
  societes: ReferentielSocietes,
): { tableAs: ReferentielAs; societes: ReferentielSocietes } {
  if (societes.producteurs !== undefined || !versionAvant(societes.version, PREMIERES_TABLES_NOMMEES))
    return { tableAs, societes };
  const producteurs: Record<string, string> = {};
  const nommees = (sources: readonly Source[]): Source[] =>
    sources.map((s) => {
      const hote = URL.canParse(s.url) ? new URL(s.url).hostname.replace(/^www\./, "") : s.url;
      producteurs[hote] = hote;
      return { ...s, producteur: hote };
    });
  const as = Object.fromEntries(
    Object.entries(tableAs.as).map(([asn, l]) => [asn, { ...l, sources: nommees(l.sources) }]),
  );
  const parCle = Object.fromEntries(
    Object.entries(societes.societes).map(([cle, s]) => [
      cle,
      { ...s, sources: nommees(s.sources), sources_mere: nommees(s.sources_mere) },
    ]),
  );
  return { tableAs: { ...tableAs, as }, societes: { ...societes, producteurs, societes: parCle } };
}

/** The three tables of a folder, checked before any use (validerReferentiels). */
export function lireReferentiels(dossier: string): Referentiels {
  const cdn = lireJson<ReferentielCdn>(path.join(dossier, "cdn.json"));
  const { tableAs, societes } = avecProducteurs(
    lireJson<ReferentielAs>(path.join(dossier, "as-societes.json")),
    lireJson<ReferentielSocietes>(path.join(dossier, "societes.json")),
  );
  const erreurs = validerReferentiels(cdn, tableAs, societes);
  if (erreurs.length > 0) throw new Error(`${dossier} : tables de référence invalides :\n- ${erreurs.join("\n- ")}`);
  return { cdn, tableAs, societes };
}

/**
 * The records of a published day by key, read from its fragments (`<dossier>/<seau>.json`, then `<seau>.1.json`… while
 * the first says it has that many parts). Only the buckets of the keys asked are read. What is missing is listed, never
 * skipped: a bucket whose first file is absent, a part beyond the first that is absent, a key that its bucket does not hold.
 */
function lireFragments<T extends { [cle: string]: unknown }>(
  racine: string,
  dossier: "noms" | "domaines",
  cle: "nom" | "domaine",
  cles: Iterable<string>,
): { trouves: Map<string, T>; absents: string[] } {
  const voulues = new Set(cles);
  const parSeau = new Map<string, string[]>();
  for (const v of voulues) parSeau.set(seau(v), [...(parSeau.get(seau(v)) ?? []), v]);
  const trouves = new Map<string, T>();
  const absents: string[] = [];
  for (const [s, clesDuSeau] of parSeau) {
    const [haut = "", bas = ""] = s.split("/");
    const fichierDe = (k: number) => path.join(racine, dossier, haut, k === 0 ? `${bas}.json` : `${bas}.${k}.json`);
    let parties = 1;
    for (let k = 0; k < parties; k += 1) {
      const fichier = fichierDe(k);
      if (!existsSync(fichier)) {
        absents.push(
          `${dossier}/${haut}/${path.basename(fichier)} (${k === 0 ? "fragment" : `partie ${k + 1} sur ${parties}`})`,
        );
        break;
      }
      const j = lireJson<Record<string, unknown>>(fichier);
      if (k === 0 && typeof j["parties"] === "number" && Number.isInteger(j["parties"]) && j["parties"] > 1)
        parties = j["parties"];
      for (const e of (j[dossier] ?? []) as T[]) {
        const nom = e[cle];
        if (typeof nom === "string" && voulues.has(nom)) trouves.set(nom, e);
      }
    }
    for (const v of clesDuSeau) if (!trouves.has(v)) absents.push(`${cle} ${v}`);
  }
  return { trouves, absents };
}

type VersionsDesRegles = {
  cdn: string;
  as: string;
  societes: string;
  methode: string;
  /** The links « network → company » the providers' own files raised that day (liens-releves.ts); null when they do not read. */
  fournisseurs: string[] | null;
  /** What the weekly re-reading of the registers said of the tables that day (pipeline/relecture.ts); null when it does not read. */
  relecture: string[] | null;
};

export type Jour = {
  date: string;
  /** Absent from an old state: the day is then left out (the replay needs schema 3). */
  schema: number | null;
  /** Absent from an old state: the referentials of the day cannot be found. */
  versions: VersionsDesRegles | null;
  domaines: EnregistrementDomaine[];
  noms: Map<string, EnregistrementNom>;
};

export type EtatLu = Pick<Jour, "date" | "schema" | "versions">;

/** What etat.json says of a day: its date, its schema and the versions of its rules, each null when the state lacks it. */
export function lireEtatJour(dossier: string): EtatLu {
  return lireEtat(lireJson<Parameters<typeof lireEtat>[0]>(path.join(dossier, "etat.json")), path.basename(dossier));
}

/** The same, from the content of an etat.json; `date`: the day's, when the state does not say it. */
export function lireEtat(
  etat: { date?: unknown; schema?: unknown; versions?: { regles?: Record<string, unknown> } | null },
  date: string,
): EtatLu {
  const r = etat.versions?.regles;
  const versions =
    r !== undefined && ["cdn", "as", "societes", "methode"].every((v) => typeof r[v] === "string")
      ? {
          ...(r as Omit<VersionsDesRegles, "fournisseurs" | "relecture">),
          fournisseurs: marquesDesRegles(r["fournisseurs"]),
          relecture: marquesLues(r["relecture"]),
        }
      : null;
  return {
    date: typeof etat.date === "string" ? etat.date : date,
    schema: typeof etat.schema === "number" ? etat.schema : null,
    versions,
  };
}

/**
 * One published day: its État domains (the index lists them) and their web names. Throws `JourIncomplet` when a fragment,
 * a part or a record the day should hold is not there.
 */
export function lireJour(dossier: string): Jour {
  const etat = lireEtatJour(dossier);
  const fichierIndex = path.join(dossier, "index", "domaines.json");
  if (!existsSync(fichierIndex)) throw new JourIncomplet(dossier, ["index/domaines.json (le périmètre du jour)"]);
  const candidats = lireJson<{ domaines: [string, number, string][] }>(fichierIndex).domaines.flatMap(
    ([d, etatPerimetre]) => (etatPerimetre === 1 ? [d] : []),
  );
  const lusDomaines = lireFragments<EnregistrementDomaine>(dossier, "domaines", "domaine", candidats);
  const domaines = [...lusDomaines.trouves.values()].filter((d) => d.perimetre === "État");
  const lusNoms = lireFragments<EnregistrementNom>(
    dossier,
    "noms",
    "nom",
    domaines.map((d) => d.nomWeb),
  );
  const absents = [...lusDomaines.absents, ...lusNoms.absents];
  if (absents.length > 0) throw new JourIncomplet(dossier, absents);
  return { ...etat, domaines, noms: lusNoms.trouves };
}
