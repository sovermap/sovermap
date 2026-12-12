// What the owner's phrase « fais le point des quotas » reads on the PC (chantier 6; docs/quotas.md): Brevo's plan and the
// e-mails of the last 30 days, by the key already in .env.local (read-only; its name only « présent » or « absent »),
// and the disk of the PC. Run with: node --env-file=.env.local scripts/entretien/quotas.mjs
// It prints figures and labels only: never a value of the environment, an address, a path of a user's folder.
// What a token cannot read stays by hand: Vercel's page of usage, in Edge (docs/quotas.md, « Qui lit quoi »).
import { existsSync, readdirSync, statfsSync, statSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

const GO = 1024 ** 3;

/** The size in bytes of a folder: every file under it, a link never followed; an unreadable entry counts for nothing. */
function taille(dossier) {
  let total = 0;
  const pile = [dossier];
  while (pile.length > 0) {
    const courant = pile.pop();
    let entrees;
    try {
      entrees = readdirSync(courant, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entrees) {
      const chemin = path.join(courant, e.name);
      if (e.isSymbolicLink()) continue;
      if (e.isDirectory()) pile.push(chemin);
      else {
        try {
          total += statSync(chemin).size;
        } catch {
          // a file that vanished: nothing to count
        }
      }
    }
  }
  return total;
}

const go = (octets) => `${(octets / GO).toFixed(2).replace(".", ",")} Go`;

console.log("— Le disque du PC —");
const disque = statfsSync(path.parse(process.cwd()).root);
const libre = Number(disque.bavail) * Number(disque.bsize);
const total = Number(disque.blocks) * Number(disque.bsize);
console.log(
  `disque : ${go(libre)} libres sur ${go(total)} (${Math.round((libre / total) * 100)} % libres ; alerte sous 20 Go)`,
);
const dossiers = [
  ["le dépôt (node_modules et .next compris)", process.cwd(), 3],
  ["%LOCALAPPDATA%\\sovermap", path.join(process.env.LOCALAPPDATA ?? "", "sovermap"), 3],
  ["Downloads\\Sovermap-C3", path.join(homedir(), "Downloads", "Sovermap-C3"), 1],
];
for (const [nom, chemin, seuil] of dossiers) {
  if (!existsSync(chemin)) {
    console.log(`${nom} : absent`);
    continue;
  }
  const octets = taille(chemin);
  console.log(`${nom} : ${go(octets)} (seuil ${seuil} Go${octets / GO >= seuil ? " : DÉPASSÉ" : ""})`);
}

console.log("— Brevo —");
const cle = process.env.BREVO_API_KEY ?? "";
console.log(`clé : ${cle === "" ? "absente" : "présente"}`);
if (cle !== "") {
  const entetes = { "api-key": cle, accept: "application/json" };
  // One line per failure, never a trace (it would carry the path of the script); 15 seconds at most per call.
  const lire = (adresse) => fetch(adresse, { headers: entetes, signal: AbortSignal.timeout(15_000) }).catch(() => null);
  const compte = await lire("https://api.brevo.com/v3/account");
  if (compte === null) console.log("compte : injoignable");
  else {
    console.log(`compte : HTTP ${compte.status}`);
    if (compte.ok) {
      const j = await compte.json();
      // The plan's type and credits only: the account's name and address are never printed.
      for (const p of j.plan ?? [])
        console.log(`offre : ${p.type}, ${p.creditsType} ${p.credits} (limite par jour pour l'offre gratuite : 300)`);
    }
  }
  const stats = await lire("https://api.brevo.com/v3/smtp/statistics/aggregatedReport?days=30");
  if (stats === null) console.log("statistiques sur 30 jours : injoignables");
  else {
    console.log(`statistiques sur 30 jours : HTTP ${stats.status}`);
    if (stats.ok) {
      const j = await stats.json();
      console.log(
        `envois : ${j.requests} ; délivrés : ${j.delivered} ; rebonds : ${(j.hardBounces ?? 0) + (j.softBounces ?? 0)} ; bloqués : ${j.blocked}`,
      );
    }
  }
}
