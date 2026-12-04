// Replays the headline figure of published days with the method and the referentials of today, offline: no DNS, no
// HTTP, nothing written in the published data. Reads the folders of days of the `donnees` branch (git archive, or a
// copy), and writes the history of the days that can be compared (rejouer.ts says how, and why a day cannot).
//   npx tsx scripts/historique/recalculer.ts <jour> [<jour> …] --referentiels <dossier> --du-jour <racine> --sortie <fichier>
// <jour>            a folder holding one published day (etat.json, noms/, domaines/ …).
// --referentiels    the referentials to apply (cdn.json, as-societes.json, societes.json); default: referentiels/.
// --du-jour         a folder with the referentials of each day, one subfolder per set, named
//                   cdn<version>-as<version>-societes<version> after the day's etat.json (versions.regles); a day whose
//                   set is missing cannot be replayed (what hides in its records cannot be told apart).
// --comme-le-jour   apply the day's own referentials instead (the proof: the replay must give back the published
//                   figure of the day, except that the method 0.4 splits « non déterminé » in two).
// --methode         the method the replay applies (default 0.4; it labels the days written).
// --sortie          the history written: { methode, referentiels, jours, exclus } (jours as agregats/historique.json).
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { jsonStable } from "../../pipeline/publication";
import { lireEtatJour, lireJour, lireReferentiels } from "./lire";
import { type FigureRejouee, rejouerJour } from "./rejouer";

const lireJson = <T>(fichier: string): T => JSON.parse(readFileSync(fichier, "utf8")) as T;

const { values: o, positionals: dossiers } = parseArgs({
  allowPositionals: true,
  options: {
    referentiels: { type: "string", default: "referentiels" },
    "du-jour": { type: "string" },
    "comme-le-jour": { type: "boolean", default: false },
    methode: { type: "string", default: "0.4" },
    sortie: { type: "string" },
  },
});

type JourSerie = {
  date: string;
  methode: string;
  reglesChangees: false;
  chiffreTitre: FigureRejouee;
  sousChiffreGouvFr: FigureRejouee | null;
};
type Exclu = { date: string; pourquoi: string };

function executer(): void {
  if (dossiers.length === 0) throw new Error("usage : tsx scripts/historique/recalculer.ts <jour> … --referentiels <dossier> --du-jour <racine>");
  const aujourdhui = lireReferentiels(o.referentiels);
  const jours: JourSerie[] = [];
  const exclus: Exclu[] = [];
  for (const dossier of dossiers.sort()) {
    const e = lireEtatJour(dossier);
    const v = e.versions;
    const etiquette = `cdn${v.cdn}-as${v.as}-societes${v.societes}`;
    const dossierJour = o["du-jour"] === undefined ? null : path.join(o["du-jour"], etiquette);
    if (e.schema < 3) {
      exclus.push({ date: e.date, pourquoi: `schéma ${e.schema} : les fiches n'ont pas le niveau du siège de la société (niveauSociete), la règle C2-4 ne se rejoue pas` });
      continue;
    }
    const j = lireJour(dossier);
    if (dossierJour === null || !existsSync(dossierJour)) {
      exclus.push({ date: j.date, pourquoi: `référentiels du jour (${etiquette}) introuvables` });
      continue;
    }
    const duJour = lireReferentiels(dossierJour);
    const r = rejouerJour(j.date, j.domaines, j.noms, duJour, o["comme-le-jour"] ? duJour : aujourdhui, o.methode);
    const n = r.noms;
    console.log(
      `${j.date} méthode ${v.methode} ${etiquette} : ${n.repondent} noms qui répondent, ${n.rejoues} rejoués, ${n.ambigus} ambigus, ${n.incoherents} incohérents, ${n.inrejouables} non rejouables ; hors UE confirmé entre ${r.horsUEConfirmeBornes[0]} et ${r.horsUEConfirmeBornes[1]}`,
    );
    for (const e of r.exemples) console.log(`    ${e.nom} : ${JSON.stringify(e.rejeu)}`);
    if (r.chiffreTitre === null) {
      exclus.push({ date: j.date, pourquoi: `${n.ambigus} nom(s) ambigu(s), ${n.incoherents} incohérent(s), ${n.inrejouables} non rejouable(s) sur ${n.repondent} : le niveau de leur réseau n'est pas publié, le recalcul en donnerait plusieurs` });
      continue;
    }
    console.log(`    chiffre-titre rejoué : ${JSON.stringify(r.chiffreTitre)}`);
    const publie = path.join(dossier, "agregats", "chiffres.json");
    if (existsSync(publie)) {
      const p = lireJson<{ chiffreTitre?: Record<string, unknown> }>(publie).chiffreTitre ?? {};
      console.log(`    publié (méthode du jour ${v.methode}) : ${JSON.stringify(p)}`);
    }
    jours.push({ date: j.date, methode: o.methode, reglesChangees: false, chiffreTitre: r.chiffreTitre, sousChiffreGouvFr: r.sousChiffreGouvFr });
  }
  if (o.sortie !== undefined) {
    const referentiels = { cdn: aujourdhui.cdn.version, as: aujourdhui.tableAs.version, societes: aujourdhui.societes.version };
    writeFileSync(o.sortie, `${jsonStable({ methode: o.methode, referentiels, jours, exclus })}\n`, "utf8");
    console.log(`${jours.length} jour(s) écrit(s), ${exclus.length} exclu(s) : ${o.sortie}`);
  }
  for (const e of exclus) console.log(`exclu ${e.date} : ${e.pourquoi}`);
}

executer();
