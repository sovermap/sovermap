// The compact base of the replay (rejeu/base/<AAAA-MM>.jsonl in the « donnees » branch): of every published day, only what a
// replay reads of it: the web name of each site of the State, and what its record says of who serves it. A published day
// weighs about 135 MB and takes about 30 seconds to read from git; a day of the base, a few tens of kilobytes. So a change
// of rules replays years in minutes, and the days before a rotation of the branch (docs/rotation-donnees.md), which git no
// longer shows, stay replayable.
// One file a month: its first day in full, then for each day only the records that differ from the day before, one record a
// line. Each day carries the checksum of its whole content, checked when it is read. A day that cannot be replayed (an old
// schema, no versions of its rules, something missing) is kept with what says why, and no record.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { type EnregistrementDomaine, type EnregistrementNom, jsonStable, sha256 } from "../../pipeline/publication";
import { type EtatLu, type Jour, JourIncomplet, lireEtat } from "./lire";

/** The version of the files' format: a file of another version is not read (the script stops, nothing is written). */
export const VERSION_BASE = 1;
export const DOSSIER_BASE = "rejeu/base";

/** What a replay reads of a site: its web name, and whether it is one of « .gouv.fr ». */
type Site = { domaine: string; nomWeb: string; gouv: boolean };
/** What a replay reads of a name's record; the rest (its provenances, its types, its ranges…) plays no part in it. */
type Fiche = Pick<
  EnregistrementNom,
  | "nom"
  | "etat"
  | "cname"
  | "familleEnEchec"
  | "cdn"
  | "exploitants"
  | "categorie"
  | "horsUE"
  | "niveau"
  | "raison"
  | "controle"
  | "tronque"
  | "reduit"
> & { reseaux: { as: number; niveau?: EnregistrementNom["niveau"] }[] };

export type JourDeBase = {
  date: string;
  /** The commit of « donnees » the day was read from: a day published again is read again. */
  commit: string;
  /** What the day's etat.json says of its schema and of its rules, as it says it. */
  etat: { date?: unknown; schema?: unknown; versions?: { regles?: Record<string, unknown> } };
  /** Why the day could not be read whole (JourIncomplet), when it could not. */
  incomplet?: string;
  sites: ReadonlyMap<string, Site>;
  fiches: ReadonlyMap<string, Fiche>;
};

const trier = <T>(m: ReadonlyMap<string, T>): [string, T][] => [...m].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
/** The checksum of all that a day says: its rules too, since they choose the tables of its day. */
const sommeDe = ({ date, commit, etat, incomplet, sites, fiches }: JourDeBase) =>
  sha256(
    jsonStable({
      entete: { date, commit, etat, ...(incomplet === undefined ? {} : { incomplet }) },
      sites: trier(sites).map(([, s]) => s),
      fiches: trier(fiches).map(([, f]) => f),
    }),
  );

function ficheDe(n: EnregistrementNom): Fiche {
  return {
    nom: n.nom,
    etat: n.etat,
    cname: n.cname,
    familleEnEchec: n.familleEnEchec,
    cdn: n.cdn,
    exploitants: n.exploitants,
    categorie: n.categorie,
    horsUE: n.horsUE,
    niveau: n.niveau,
    controle: n.controle,
    reseaux: n.reseaux.map((r) => ({ as: r.as, ...(r.niveau === undefined ? {} : { niveau: r.niveau }) })),
    ...(n.raison === undefined ? {} : { raison: n.raison }),
    ...(n.tronque === undefined ? {} : { tronque: n.tronque }),
    ...(n.reduit === undefined ? {} : { reduit: n.reduit }),
  };
}

/** A day as the base keeps it, from what was read of it (`lu`: the day, why it is incomplete, or null: not to be read). */
export function reduire(
  date: string,
  commit: string,
  etat: JourDeBase["etat"],
  lu: Jour | { incomplet: string } | null,
): JourDeBase {
  const entete = {
    date,
    commit,
    etat: {
      date: etat.date,
      schema: etat.schema,
      ...(etat.versions?.regles === undefined ? {} : { versions: { regles: etat.versions.regles } }),
    },
  };
  if (lu === null) return { ...entete, sites: new Map(), fiches: new Map() };
  if ("incomplet" in lu) return { ...entete, incomplet: lu.incomplet, sites: new Map(), fiches: new Map() };
  return {
    ...entete,
    sites: new Map(
      lu.domaines.map((d) => [
        d.domaine,
        { domaine: d.domaine, nomWeb: d.nomWeb, gouv: d.raisons.includes("gouv.fr") },
      ]),
    ),
    fiches: new Map([...lu.noms].map(([nom, n]) => [nom, ficheDe(n)])),
  };
}

/** What a replay needs of a layer it does not replay: a layer without an answer, counted nowhere. */
const SANS_COUCHE = { categorie: "non déterminé", horsUE: null, niveau: "non déterminé", hotes: [] } as const;

/** The day as the replay reads it (lire.ts, Jour), rebuilt from the base; an incomplete day throws, as its files did. */
export function jourDe(j: JourDeBase): Jour {
  if (j.incomplet !== undefined) throw new JourIncomplet(j.date, [], j.incomplet);
  const domaines = [...j.sites.values()].map(
    (s) =>
      ({
        domaine: s.domaine,
        nomWeb: s.nomWeb,
        perimetre: "État",
        raisons: s.gouv ? ["gouv.fr"] : [],
        zone: { etat: "echec" },
        serveursDeNoms: SANS_COUCHE,
        messagerie: { ...SANS_COUCHE, etat: "echec" },
      }) as unknown as EnregistrementDomaine,
  );
  const noms = new Map(
    [...j.fiches].map(([nom, f]) => [
      nom,
      { ...f, reseaux: f.reseaux.map((r) => ({ ...r, plage: null })) } as unknown as EnregistrementNom,
    ]),
  );
  return { ...lireEtat(j.etat, j.date), domaines, noms };
}

export const etatDeBase = (j: JourDeBase): EtatLu => lireEtat(j.etat, j.date);

/** The text of a month: its days in date order, the first in full, each other as its differences with the one before. */
export function ecrireMois(jours: readonly JourDeBase[]): string {
  const lignes: string[] = [];
  let sites: ReadonlyMap<string, Site> = new Map();
  let fiches: ReadonlyMap<string, Fiche> = new Map();
  for (const j of [...jours].sort((a, b) => (a.date < b.date ? -1 : 1))) {
    const { date, commit, etat, incomplet } = j;
    const vide = j.sites.size === 0 && j.fiches.size === 0;
    lignes.push(
      jsonStable({
        jour: date,
        version: VERSION_BASE,
        commit,
        etat,
        ...(incomplet === undefined ? {} : { incomplet }),
        ...(vide ? { vide } : {}),
        somme: sommeDe(j),
      }),
    );
    // A day without records changes nothing for the next one's differences.
    if (vide) continue;
    const ecrire = <T>(cle: "site" | "fiche", avant: ReadonlyMap<string, T>, apres: ReadonlyMap<string, T>) => {
      for (const [k] of trier(avant)) if (!apres.has(k)) lignes.push(jsonStable({ [`${cle}Retire`]: k }));
      for (const [k, v] of trier(apres)) {
        const texte = jsonStable(v);
        const ancien = avant.get(k);
        if (ancien === undefined || jsonStable(ancien) !== texte) lignes.push(jsonStable({ [cle]: v }));
      }
    };
    ecrire("site", sites, j.sites);
    ecrire("fiche", fiches, j.fiches);
    sites = j.sites;
    fiches = j.fiches;
  }
  return `${lignes.join("\n")}\n`;
}

/** The days of a month's file. Anything that does not read, or a wrong checksum, throws: a day is never guessed. */
export function lireMois(texte: string): JourDeBase[] {
  const jours: { entete: Omit<JourDeBase, "sites" | "fiches">; vide: boolean; somme: unknown }[] = [];
  const lus: JourDeBase[] = [];
  const sites = new Map<string, Site>();
  const fiches = new Map<string, Fiche>();
  const finir = () => {
    const dernier = jours.at(-1);
    if (dernier === undefined) return;
    const plein = !dernier.vide;
    const j: JourDeBase = {
      ...dernier.entete,
      sites: plein ? new Map(sites) : new Map(),
      fiches: plein ? new Map(fiches) : new Map(),
    };
    if (sommeDe(j) !== dernier.somme)
      throw new Error(`base du rejeu : la somme du ${j.date} ne correspond pas à son contenu`);
    lus.push(j);
  };
  for (const ligne of texte.split("\n")) {
    if (ligne === "") continue;
    const l = JSON.parse(ligne) as Record<string, unknown>;
    if (typeof l["jour"] === "string") {
      finir();
      if (l["version"] !== VERSION_BASE) throw new Error(`base du rejeu : version ${String(l["version"])} inconnue`);
      jours.push({
        entete: {
          date: l["jour"],
          commit: String(l["commit"]),
          etat: l["etat"] as JourDeBase["etat"],
          ...(typeof l["incomplet"] === "string" ? { incomplet: l["incomplet"] } : {}),
        },
        vide: l["vide"] === true,
        somme: l["somme"],
      });
      continue;
    }
    if (jours.length === 0) throw new Error("base du rejeu : une fiche avant le premier jour");
    if (typeof l["siteRetire"] === "string") sites.delete(l["siteRetire"]);
    else if (typeof l["ficheRetire"] === "string") fiches.delete(l["ficheRetire"]);
    else if (l["site"] !== undefined) {
      const s = l["site"] as Site;
      sites.set(s.domaine, s);
    } else if (l["fiche"] !== undefined) {
      const f = l["fiche"] as Fiche;
      fiches.set(f.nom, f);
    } else throw new Error("base du rejeu : une ligne ne se lit pas");
  }
  finir();
  return lus;
}

const MOTIF_MOIS = /^\d{4}-\d{2}\.jsonl$/;

/** Every day of a base's folder, by date; none when the folder does not exist yet. */
export function lireBase(dossier: string): Map<string, JourDeBase> {
  const jours = new Map<string, JourDeBase>();
  if (!existsSync(dossier)) return jours;
  for (const fichier of readdirSync(dossier).filter((f) => MOTIF_MOIS.test(f)))
    for (const j of lireMois(readFileSync(path.join(dossier, fichier), "utf8"))) {
      if (`${j.date.slice(0, 7)}.jsonl` !== fichier) throw new Error(`base du rejeu : ${j.date} rangé dans ${fichier}`);
      jours.set(j.date, j);
    }
  return jours;
}

/** Writes the base, one file a month. */
export function ecrireBase(dossier: string, jours: Iterable<JourDeBase>): void {
  const parMois = new Map<string, JourDeBase[]>();
  for (const j of jours) parMois.set(j.date.slice(0, 7), [...(parMois.get(j.date.slice(0, 7)) ?? []), j]);
  mkdirSync(dossier, { recursive: true });
  for (const [mois, siens] of parMois) writeFileSync(path.join(dossier, `${mois}.jsonl`), ecrireMois(siens), "utf8");
}
