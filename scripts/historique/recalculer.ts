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
// A day that is incomplete (a fragment, a part or a record missing, an old schema, no versions of its rules) or that cannot be
// replayed without guessing is left out, with its reason, in `exclus`: it never stops the others (serie.ts).
import { writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { jsonStable } from "../../pipeline/publication";
import { lireReferentiels } from "./lire";
import { recalculerJours } from "./serie";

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

if (dossiers.length === 0) throw new Error("usage : tsx scripts/historique/recalculer.ts <jour> … --referentiels <dossier> --du-jour <racine>");
const aujourdhui = lireReferentiels(o.referentiels);
const { jours, exclus } = recalculerJours(
  dossiers,
  { aujourdhui, duJour: o["du-jour"], commeLeJour: o["comme-le-jour"], methode: o.methode },
  (ligne) => console.log(ligne),
);
if (o.sortie !== undefined) {
  const referentiels = { cdn: aujourdhui.cdn.version, as: aujourdhui.tableAs.version, societes: aujourdhui.societes.version };
  writeFileSync(o.sortie, `${jsonStable({ methode: o.methode, referentiels, jours, exclus })}
`, "utf8");
  console.log(`${jours.length} jour(s) écrit(s), ${exclus.length} exclu(s) : ${o.sortie}`);
}
for (const e of exclus) console.log(`exclu ${e.date} : ${e.pourquoi}`);
