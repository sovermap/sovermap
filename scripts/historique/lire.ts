// Reads the published days (folders of the `donnees` branch) and the referentials, for the replay of the history.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { ReferentielCdn } from "../../pipeline/cdn";
import type { EnregistrementDomaine, EnregistrementNom } from "../../pipeline/publication";
import { seau } from "../../pipeline/publication";
import { type ReferentielAs, type ReferentielSocietes, validerReferentiels } from "../../pipeline/societes";
import type { Referentiels } from "./rejouer";

const lireJson = <T>(fichier: string): T => JSON.parse(readFileSync(fichier, "utf8")) as T;

/** The three tables of a folder, checked before any use (validerReferentiels). */
export function lireReferentiels(dossier: string): Referentiels {
  const cdn = lireJson<ReferentielCdn>(path.join(dossier, "cdn.json"));
  const tableAs = lireJson<ReferentielAs>(path.join(dossier, "as-societes.json"));
  const societes = lireJson<ReferentielSocietes>(path.join(dossier, "societes.json"));
  const erreurs = validerReferentiels(cdn, tableAs, societes);
  if (erreurs.length > 0) throw new Error(`${dossier} : tables de référence invalides :\n- ${erreurs.join("\n- ")}`);
  return { cdn, tableAs, societes };
}

/**
 * The records of a published day by key, read from its fragments (`<dossier>/<seau>.json`, then `<seau>.1.json`… when
 * the first says it has several parts). Only the buckets of the keys asked are read.
 */
function lireFragments<T extends { [cle: string]: unknown }>(
  racine: string,
  dossier: "noms" | "domaines",
  cle: "nom" | "domaine",
  cles: Iterable<string>,
): Map<string, T> {
  const voulues = new Set(cles);
  const seaux = new Set([...voulues].map(seau));
  const trouves = new Map<string, T>();
  for (const s of seaux) {
    const [haut = "", bas = ""] = s.split("/");
    let parties = 1;
    for (let k = 0; k < parties; k += 1) {
      const fichier = path.join(racine, dossier, haut, k === 0 ? `${bas}.json` : `${bas}.${k}.json`);
      if (!existsSync(fichier)) break;
      const j = lireJson<Record<string, unknown>>(fichier);
      if (k === 0 && typeof j["parties"] === "number") parties = j["parties"];
      for (const e of (j[dossier] ?? []) as T[]) {
        const nom = e[cle];
        if (typeof nom === "string" && voulues.has(nom)) trouves.set(nom, e);
      }
    }
  }
  return trouves;
}

type EtatJour = {
  date: string;
  schema: number;
  versions: { regles: { cdn: string; as: string; societes: string; methode: string } };
};

export type Jour = {
  date: string;
  schema: number;
  versions: EtatJour["versions"]["regles"];
  domaines: EnregistrementDomaine[];
  noms: Map<string, EnregistrementNom>;
};

/** What etat.json says of a day: its date, its schema and the versions of its rules. */
export function lireEtatJour(dossier: string): Pick<Jour, "date" | "schema" | "versions"> {
  const etat = lireJson<EtatJour>(path.join(dossier, "etat.json"));
  return { date: etat.date, schema: etat.schema, versions: etat.versions.regles };
}

/** One published day: its État domains (the index lists them) and their web names. */
export function lireJour(dossier: string): Jour {
  const etat = lireEtatJour(dossier);
  const fichierIndex = path.join(dossier, "index", "domaines.json");
  const candidats = existsSync(fichierIndex)
    ? lireJson<{ domaines: [string, number, string][] }>(fichierIndex).domaines.flatMap(([d, etatPerimetre]) => (etatPerimetre === 1 ? [d] : []))
    : null;
  if (candidats === null) throw new Error(`${dossier} : pas d'index/domaines.json, le périmètre du jour ne se lit pas`);
  const domaines = [...lireFragments<EnregistrementDomaine>(dossier, "domaines", "domaine", candidats).values()].filter((d) => d.perimetre === "État");
  const noms = lireFragments<EnregistrementNom>(dossier, "noms", "nom", domaines.map((d) => d.nomWeb));
  return { ...etat, domaines, noms };
}
