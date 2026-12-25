// The series of replayed days: each published day is read, replayed with the rules of today, and either written to the series
// or left out with its reason. Nothing is guessed and nothing stops the others: a day with an old schema, without the versions
// of its rules, with a fragment missing, or with a name that cannot be replayed is an exclusion, never a crash.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { avecRelecture } from "../../pipeline/relecture";
import { avecLiensReleves } from "./liens-releves";
import { type EtatLu, type Jour, JourIncomplet, lireEtatJour, lireJour, lireReferentiels } from "./lire";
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

/** What `recalculerJour` says of a day: its figure in the series, or why it is left out; and a line for each step worth reading. */
export type JourRecalcule = { jour: JourSerie } | { exclu: Exclu };

/**
 * One published day, replayed or left out. `e`: what its state says; `lire`: its records, read only when its schema, its
 * rules and its tables allow a replay (JourIncomplet: something is missing).
 */
export function recalculerJour(
  e: EtatLu,
  lire: () => Jour,
  o: OptionsSerie,
  dire: (ligne: string) => void = () => undefined,
): JourRecalcule {
  const exclure = (pourquoi: string): JourRecalcule => ({ exclu: { date: e.date, pourquoi } });
  // The schema and the versions come first: an old state has neither the level of the company's seat nor the versions.
  if (e.schema === null || e.schema < 3) {
    return exclure(
      `schéma ${e.schema === null ? "inconnu" : e.schema} : les fiches n'ont pas le niveau du siège de la société (niveauSociete), la règle du siège de la société ne se rejoue pas`,
    );
  }
  if (e.versions === null) {
    return exclure(
      "les versions des règles du jour ne sont pas dans etat.json : ses référentiels ne se retrouvent pas",
    );
  }
  const v = e.versions;
  const etiquette = `cdn${v.cdn}-as${v.as}-societes${v.societes}`;
  const dossierJour = o.duJour === undefined ? null : path.join(o.duJour, etiquette);
  if (dossierJour === null || !existsSync(dossierJour))
    return exclure(`référentiels du jour (${etiquette}) introuvables`);
  let j;
  try {
    j = lire();
  } catch (erreur) {
    if (!(erreur instanceof JourIncomplet)) throw erreur;
    return exclure(`jour incomplet : ${erreur.manque}`);
  }
  // The tables of the day as the weekly re-reading left them: a mark that does nothing on them is not one of that day.
  const relues = avecRelecture(lireReferentiels(dossierJour), { date: e.date, marques: v.relecture ?? [] });
  if (v.relecture === null || relues.utiles.length !== v.relecture.length)
    return exclure("une marque de la relecture des sources ce jour-là ne s'explique pas");
  const { tables } = relues;
  const leves =
    v.fournisseurs === null
      ? { inexpliquee: "liste illisible" }
      : avecLiensReleves(tables.tableAs, v.fournisseurs, e.date);
  if ("inexpliquee" in leves) {
    return exclure(
      `un lien relevé ce jour-là par le fichier d'un fournisseur ne s'explique pas (${leves.inexpliquee})`,
    );
  }
  const duJour = { ...tables, tableAs: leves.tableAs };
  const r = rejouerJour(j.date, j.domaines, j.noms, duJour, o.commeLeJour ? duJour : o.aujourdhui, o.methode, tables);
  const n = r.noms;
  dire(
    `${j.date} méthode ${v.methode} ${etiquette} : ${n.repondent} noms qui répondent, ${n.rejoues} rejoués, ${n.ambigus} ambigus, ${n.incoherents} incohérents, ${n.inrejouables} non rejouables ; hors UE confirmé entre ${r.horsUEConfirmeBornes[0]} et ${r.horsUEConfirmeBornes[1]}`,
  );
  for (const ex of r.exemples) dire(`    ${ex.nom} : ${JSON.stringify(ex.rejeu)}`);
  if (r.chiffreTitre === null) {
    return exclure(
      `${n.ambigus} nom(s) ambigu(s), ${n.incoherents} incohérent(s), ${n.inrejouables} non rejouable(s) sur ${n.repondent} : le jour ne se rejoue pas sans rien deviner`,
    );
  }
  dire(`    chiffre-titre rejoué : ${JSON.stringify(r.chiffreTitre)}`);
  return {
    jour: {
      date: j.date,
      methode: o.methode,
      reglesChangees: false,
      chiffreTitre: r.chiffreTitre,
      sousChiffreGouvFr: r.sousChiffreGouvFr,
    },
  };
}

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
    const r = recalculerJour(e, () => lireJour(dossier), o, dire);
    if ("exclu" in r) {
      exclus.push(r.exclu);
      continue;
    }
    const publie = path.join(dossier, "agregats", "chiffres.json");
    if (existsSync(publie)) {
      const p = lireJson<{ chiffreTitre?: Record<string, unknown> }>(publie).chiffreTitre ?? {};
      dire(`    publié (méthode du jour ${e.versions?.methode ?? "?"}) : ${JSON.stringify(p)}`);
    }
    jours.push(r.jour);
  }
  return { jours, exclus };
}
