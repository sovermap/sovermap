// The series of replayed days: each published day is read, replayed with the rules of today, and either written to the series
// or left out with its reason. Nothing is guessed and nothing stops the others: a day with an old schema, without the versions
// of its rules, with a fragment missing, or with a name that cannot be replayed is an exclusion, never a crash.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { avecLiensReleves } from "./liens-releves";
import { JourIncomplet, lireEtatJour, lireJour, lireReferentiels } from "./lire";
import { type FigureRejouee, type Referentiels, rejouerJour } from "./rejouer";

export type JourSerie = {
  date: string;
  methode: string;
  reglesChangees: false;
  chiffreTitre: FigureRejouee;
  sousChiffreGouvFr: FigureRejouee | null;
};
export type Exclu = { date: string; pourquoi: string };
export type OptionsSerie = {
  /** The referentials the replay applies, with the links raised by the rules of today (liens-releves.ts). */
  aujourdhui: Referentiels;
  /** A folder with the referentials of each day, one subfolder per set (`cdn<v>-as<v>-societes<v>`); without it, no day is replayed. */
  duJour: string | undefined;
  /** Apply the day's own referentials (the proof: the replay gives back the published figure). */
  commeLeJour: boolean;
  /** The method the replay applies; it labels the days written. */
  methode: string;
};

const lireJson = <T>(fichier: string): T => JSON.parse(readFileSync(fichier, "utf8")) as T;

/** The days of the folders given, replayed or left out; `dire` receives a line for each step worth reading. */
export function recalculerJours(
  dossiers: readonly string[],
  o: OptionsSerie,
  dire: (ligne: string) => void = () => undefined,
): { jours: JourSerie[]; exclus: Exclu[] } {
  const jours: JourSerie[] = [];
  const exclus: Exclu[] = [];
  for (const dossier of [...dossiers].sort()) {
    const exclure = (date: string, pourquoi: string) => exclus.push({ date, pourquoi });
    if (!existsSync(path.join(dossier, "etat.json"))) {
      exclure(path.basename(dossier), "etat.json absent : le jour ne se lit pas");
      continue;
    }
    let e;
    try {
      e = lireEtatJour(dossier);
    } catch {
      exclure(path.basename(dossier), "etat.json illisible : le jour ne se lit pas");
      continue;
    }
    // The schema and the versions come first: an old state has neither the level of the company's seat nor the versions.
    if (e.schema === null || e.schema < 3) {
      exclure(e.date, `schéma ${e.schema === null ? "inconnu" : e.schema} : les fiches n'ont pas le niveau du siège de la société (niveauSociete), la règle du siège de la société ne se rejoue pas`);
      continue;
    }
    if (e.versions === null) {
      exclure(e.date, "les versions des règles du jour ne sont pas dans etat.json : ses référentiels ne se retrouvent pas");
      continue;
    }
    const v = e.versions;
    const etiquette = `cdn${v.cdn}-as${v.as}-societes${v.societes}`;
    const dossierJour = o.duJour === undefined ? null : path.join(o.duJour, etiquette);
    if (dossierJour === null || !existsSync(dossierJour)) {
      exclure(e.date, `référentiels du jour (${etiquette}) introuvables`);
      continue;
    }
    let j;
    try {
      j = lireJour(dossier);
    } catch (erreur) {
      if (!(erreur instanceof JourIncomplet)) throw erreur;
      exclure(e.date, `jour incomplet : ${erreur.message.replace(`${dossier} : `, "")}`);
      continue;
    }
    const tables = lireReferentiels(dossierJour);
    const leves = v.fournisseurs === null ? { inexpliquee: "liste illisible" } : avecLiensReleves(tables.tableAs, v.fournisseurs, e.date);
    if ("inexpliquee" in leves) {
      exclure(e.date, `un lien relevé ce jour-là par le fichier d'un fournisseur ne s'explique pas (${leves.inexpliquee})`);
      continue;
    }
    const duJour = { ...tables, tableAs: leves.tableAs };
    const r = rejouerJour(j.date, j.domaines, j.noms, duJour, o.commeLeJour ? duJour : o.aujourdhui, o.methode, tables);
    const n = r.noms;
    dire(
      `${j.date} méthode ${v.methode} ${etiquette} : ${n.repondent} noms qui répondent, ${n.rejoues} rejoués, ${n.ambigus} ambigus, ${n.incoherents} incohérents, ${n.inrejouables} non rejouables ; hors UE confirmé entre ${r.horsUEConfirmeBornes[0]} et ${r.horsUEConfirmeBornes[1]}`,
    );
    for (const ex of r.exemples) dire(`    ${ex.nom} : ${JSON.stringify(ex.rejeu)}`);
    if (r.chiffreTitre === null) {
      exclure(j.date, `${n.ambigus} nom(s) ambigu(s), ${n.incoherents} incohérent(s), ${n.inrejouables} non rejouable(s) sur ${n.repondent} : le jour ne se rejoue pas sans rien deviner`);
      continue;
    }
    dire(`    chiffre-titre rejoué : ${JSON.stringify(r.chiffreTitre)}`);
    const publie = path.join(dossier, "agregats", "chiffres.json");
    if (existsSync(publie)) {
      const p = lireJson<{ chiffreTitre?: Record<string, unknown> }>(publie).chiffreTitre ?? {};
      dire(`    publié (méthode du jour ${v.methode}) : ${JSON.stringify(p)}`);
    }
    jours.push({ date: j.date, methode: o.methode, reglesChangees: false, chiffreTitre: r.chiffreTitre, sousChiffreGouvFr: r.sousChiffreGouvFr });
  }
  return { jours, exclus };
}
