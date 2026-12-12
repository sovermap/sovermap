// The uncertainty of a published day, layer by layer, for the « État » domains and for all domains (chantier 6, C.1 and C.6):
// how many are confirmé, probable, « maison mère non trouvée », « non déterminé » or « ne répond pas », and the reasons of
// the last two, by number of domains. Read from git only (the branch `donnees` of a repository): no DNS, no HTTP.
//   npx tsx scripts/mesures/incertitude-c6.ts [--depot <dossier>] [--ref <ref>] [--sortie <fichier.json>]
// The same measure before and after a change (a new set of referentials, the second opinion) is made with the same command
// on two refs; the replayed series of the Qualité page (rejeu) says the same for the days before.
import { execFileSync, spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { parseArgs } from "node:util";

const { values: o } = parseArgs({
  options: {
    depot: { type: "string", default: "." },
    ref: { type: "string", default: "origin/donnees" },
    sortie: { type: "string" },
  },
});
const depot = o.depot ?? ".";
const ref = o.ref ?? "origin/donnees";

type Couche = { niveau?: string; categorie?: string; horsUE?: boolean | null; raison?: string; etat?: string };
type Domaine = {
  domaine: string;
  nomWeb: string;
  perimetre: string;
  zone: { etat: string };
  serveursDeNoms: Couche;
  messagerie: Couche;
};
type Nom = Couche & { nom: string };

/** Reads blobs by their identifier with a single `git cat-file --batch`, in the order asked. */
function lireBlobs(identifiants: readonly string[]): Promise<unknown[]> {
  return new Promise((resoudre, rejeter) => {
    const p = spawn("git", ["cat-file", "--batch"], { cwd: depot });
    const morceaux: Buffer[] = [];
    p.stdout.on("data", (d: Buffer) => morceaux.push(d));
    p.on("error", rejeter);
    p.on("close", () => {
      const t = Buffer.concat(morceaux);
      const sortie: unknown[] = [];
      let i = 0;
      while (i < t.length) {
        const fin = t.indexOf(10, i);
        const taille = Number(t.subarray(i, fin).toString().split(" ")[2]);
        sortie.push(JSON.parse(t.subarray(fin + 1, fin + 1 + taille).toString("utf8")));
        i = fin + 1 + taille + 1;
      }
      resoudre(sortie);
    });
    p.stdin.end(`${identifiants.join("\n")}\n`);
  });
}

const arbre = execFileSync("git", ["ls-tree", "-r", ref, "--", "domaines", "noms"], {
  cwd: depot,
  maxBuffer: 1 << 29,
  encoding: "utf8",
})
  .split("\n")
  .filter(Boolean)
  .map((ligne) => {
    const [meta = "", chemin = ""] = ligne.split("\t");
    return { sha: meta.split(" ")[2] ?? "", chemin };
  });
const fragments = async <T>(dossier: string, cle: string): Promise<T[]> =>
  (await lireBlobs(arbre.filter((f) => f.chemin.startsWith(`${dossier}/`)).map((f) => f.sha))).flatMap(
    (f) => ((f as Record<string, unknown>)[cle] as T[] | undefined) ?? [],
  );
const domaines = await fragments<Domaine>("domaines", "domaines");
const noms = new Map((await fragments<Nom>("noms", "noms")).map((n) => [n.nom, n]));

/** The class of a layer: what the figures of the site count it as. */
function classe(c: Couche, repond: boolean): string {
  if (!repond) return "ne répond pas";
  if (c.niveau === "non déterminé" || c.horsUE === null || c.categorie === "non déterminé")
    return c.raison === "mere-non-trouvee" ? "maison mère non trouvée" : "non déterminé";
  return c.niveau ?? "?";
}

const comptes: Record<string, Record<string, number>> = {};
const causes: Record<string, Record<string, number>> = {};
function ajouter(perimetre: string, couche: string, classement: string, raison: string | undefined) {
  const cle = `${perimetre} | ${couche}`;
  (comptes[cle] ??= {})[classement] = ((comptes[cle] ??= {})[classement] ?? 0) + 1;
  if (classement === "non déterminé" || classement === "ne répond pas") {
    const c = (causes[cle] ??= {});
    const k = `${classement} : ${raison ?? "-"}`;
    c[k] = (c[k] ?? 0) + 1;
  }
}
for (const d of domaines) {
  for (const perimetre of ["tous", ...(d.perimetre === "État" ? ["État"] : [])]) {
    const web = noms.get(d.nomWeb);
    if (web !== undefined)
      ajouter(perimetre, "web", classe(web, web.etat === "ok"), web.etat !== "ok" ? web.etat : web.raison);
    if (d.zone.etat === "ok") {
      const c = d.serveursDeNoms;
      ajouter(perimetre, "serveurs de noms", classe(c, c.raison !== "hotes-muets"), c.raison);
    }
    if (d.messagerie.etat === "ok") {
      const c = d.messagerie;
      ajouter(perimetre, "messagerie", classe(c, c.raison !== "hotes-muets"), c.raison);
    }
  }
}

const pourcent = (n: number, total: number) =>
  `${n} (${((100 * n) / Math.max(1, total)).toFixed(1).replace(".", ",")} %)`;
console.log(`${ref} : ${domaines.length} domaines, ${noms.size} noms`);
for (const [cle, v] of Object.entries(comptes)) {
  const total = Object.values(v).reduce((a, b) => a + b, 0);
  console.log(
    `${cle} (${total}) : ${Object.entries(v)
      .map(([k, n]) => `${k} ${pourcent(n, total)}`)
      .join(" ; ")}`,
  );
  const c = causes[cle];
  if (c !== undefined)
    console.log(
      `    causes : ${Object.entries(c)
        .sort((a, b) => b[1] - a[1])
        .map(([k, n]) => `${k} = ${n}`)
        .join(" ; ")}`,
    );
}
if (o.sortie !== undefined)
  writeFileSync(
    o.sortie,
    `${JSON.stringify({ ref, domaines: domaines.length, noms: noms.size, comptes, causes }, null, 2)}\n`,
  );
