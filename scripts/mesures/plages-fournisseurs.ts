// What the providers' own files say of the AS table, read from a work folder of the collection (its `sources/`: the
// copy of IPtoASN, the two RIS tables and the providers' files, each with its `.meta.json`), without touching anything:
// the day's line of the report, then, for each file, the AS that announce its ranges and the links it would raise.
//   npx tsx scripts/mesures/plages-fournisseurs.ts <dossier de travail>
import { readFileSync } from "node:fs";
import path from "node:path";
import { gunzipBorne } from "../../pipeline/gzip";
import {
  appliquerDeclarations,
  lireDeclarations,
  PLAGES_MINIMUM,
  resumeDeclarations,
} from "../../pipeline/plages-fournisseurs";
import { TableIpToAsn, TableRis } from "../../pipeline/reseau";
import type { ReferentielAs } from "../../pipeline/societes";

const dossier = process.argv[2];
if (dossier === undefined)
  throw new Error("usage : npx tsx scripts/mesures/plages-fournisseurs.ts <dossier de travail>");
const lire = (id: string) => gunzipBorne(readFileSync(path.join(dossier, "sources", id))).toString("utf8");
const iptoasn = new TableIpToAsn(lire("iptoasn"));
const ris = new TableRis([lire("ris-ipv4"), lire("ris-ipv6")]);
const tableAs = JSON.parse(readFileSync("referentiels/as-societes.json", "utf8")) as ReferentielAs;

const { declarations, ecartes } = lireDeclarations(dossier, iptoasn, ris, new Date());
const { effets } = appliquerDeclarations(tableAs, declarations);
console.log(resumeDeclarations(declarations, effets, ecartes));
for (const d of declarations) {
  console.log(`\n${d.fournisseur.nom} : ${d.plages} plages lues, minimum ${PLAGES_MINIMUM} par AS`);
  for (const [asn, n] of [...d.parAs].sort((a, b) => b[1] - a[1]).slice(0, 15)) {
    const ligne = tableAs.as[String(asn)];
    const dit =
      ligne === undefined
        ? "absente de la table"
        : `${ligne.societe}, ${new Set(ligne.sources.map((s) => new URL(s.url).hostname.replace(/^www\./, ""))).size} producteur(s)${
            d.fournisseur.societes.includes(ligne.societe) ? ", société du fournisseur" : ", autre société"
          }`;
    console.log(`  AS${asn} : ${n} plages ; ${dit}`);
  }
}
