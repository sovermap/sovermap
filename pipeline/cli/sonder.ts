// The health probe of a measuring machine (pipeline/sonde.ts), before the first question of a half:
//   npx tsx pipeline/cli/sonder.ts [--resolveur 127.0.0.1:5300] [--echantillon 300] [--seuil 0.12]
// It reads the reference list of the repository (referentiels/listes/, the latest dated copy) and the pinned Public
// Suffix List, draws its sample of registrable domains at random, measures it through the machine's resolver at a
// gentle pace, and prints one line with its verdict. Exit 0: the path is healthy; exit 2: it is degraded (more than
// the threshold of the sample in failure: the job must not start the day on this machine); exit 1: an error (the
// workflow reads it as « no verdict » and measures all the same: a broken probe never stops the collection).
// Outside GitHub Actions, 200 names at most (CLAUDE.md: never a full collection from a personal computer).
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { verifierLimite } from "../garde";
import { ClientUdp } from "../dns-bas";
import { lignesCsv, nomValide } from "../liste";
import { raisonExclusion } from "../noms";
import { domaineEnregistrable, lireListeSuffixes } from "../psl";
import { ECHANTILLON_SONDE, choisirEchantillon, SEUIL_SONDE, sonder } from "../sonde";

const { values: o } = parseArgs({
  options: {
    resolveur: { type: "string", default: "127.0.0.1:5300" },
    echantillon: { type: "string", default: String(ECHANTILLON_SONDE) },
    seuil: { type: "string", default: String(SEUIL_SONDE) },
  },
});
const RACINE = process.cwd();
const lire = (...morceaux: string[]) => readFileSync(path.join(...morceaux), "utf8");

async function principal(): Promise<number> {
  const nombre = Number(o.echantillon);
  const seuil = Number(o.seuil);
  if (!Number.isInteger(nombre) || nombre < 1) throw new Error("--echantillon : un nombre entier, au moins 1");
  if (!(seuil > 0 && seuil < 1)) throw new Error("--seuil : un nombre entre 0 et 1");
  verifierLimite(nombre);
  const fichierPsl = readdirSync(path.join(RACINE, "referentiels/psl"))
    .filter((f) => /^public_suffix_list-\d{4}-\d{2}-\d{2}\.dat$/.test(f))
    .sort()
    .at(-1);
  const fichierListe = readdirSync(path.join(RACINE, "referentiels/listes"))
    .filter((f) => /^liste-dinum-\d{4}-\d{2}-\d{2}\.csv$/.test(f))
    .sort()
    .at(-1);
  if (fichierPsl === undefined || fichierListe === undefined) throw new Error("referentiels : liste ou PSL absente");
  const psl = lireListeSuffixes(lire(RACINE, "referentiels/psl", fichierPsl));
  const domaines = new Set<string>();
  let premiere = true;
  for (const ligne of lignesCsv(lire(RACINE, "referentiels/listes", fichierListe))) {
    if (premiere) {
      premiere = false; // the header: name,type
      continue;
    }
    const nom = nomValide(ligne[0] ?? "");
    const domaine = nom === null ? null : domaineEnregistrable(nom, psl);
    // The collection does not measure the internal zones (rie.gouv.fr: « ni mesurés », methode.md § 3): nor does the probe.
    if (nom !== null && domaine !== null && raisonExclusion(nom, domaine) === null) domaines.add(domaine);
  }
  const [hote, port] = o.resolveur.split(":");
  const client = new ClientUdp("knot", hote ?? o.resolveur, port === undefined ? 53 : Number(port), 12_000);
  const echantillon = choisirEchantillon([...domaines], nombre, Date.now());
  // A sample of nothing proves nothing: an error (exit 1, « no verdict »), never a healthy path.
  if (echantillon.length === 0) throw new Error("la liste ne donne aucun domaine à sonder");
  const debut = Date.now();
  try {
    const verdict = await sonder(echantillon, client, (nom) => domaineEnregistrable(nom, psl) ?? nom, { seuil });
    const minutes = ((Date.now() - debut) / 60_000).toFixed(1);
    console.log(
      `sonde : ${verdict.enEchec} domaines en échec sur ${verdict.echantillon} (${(100 * verdict.taux).toFixed(1)} %, ` +
        `seuil ${(100 * verdict.seuil).toFixed(0)} %), ${minutes} min : ${verdict.degradee ? "chemin DÉGRADÉ" : "chemin sain"}`,
    );
    return verdict.degradee ? 2 : 0;
  } finally {
    client.fermer();
  }
}

principal().then(
  (code) => process.exit(code),
  (erreur: unknown) => {
    console.error(`sonde : erreur : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
    process.exit(1);
  },
);
