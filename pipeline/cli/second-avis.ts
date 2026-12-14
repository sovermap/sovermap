// The second opinion of every name (chantier 6, C.2): run by the job « second-avis » of .github/workflows/collecte.yml after the day's publication.
// It reads the day's observations (the Actions cache), asks Cloudflare 1.1.1.1 about the names the day's controls did not
// reach, at its own polite pace and within its own time limit, and writes its answers for the next day's assembly. It
// never touches the published data and never fails a day: whatever goes wrong, the names stay « probable ».
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { gunzipSync } from "node:zlib";
import { ClientCadence, controler } from "../controle";
import { ClientUdp } from "../dns-bas";
import type { Etat, MesureNom } from "../mesure";
import { ecrireSecondAvis, nomsAInterroger, RESOLVEUR, type SecondAvis } from "../second-avis";

const { values: o } = parseArgs({
  options: {
    veille: { type: "string" },
    sortie: { type: "string" },
    resolveur: { type: "string", default: "1.1.1.1" },
    // Questions per second (a name is two questions, A and AAAA): the whole pass, whatever the number in flight. Never above
    // the published pace (docs/sources.md, card 14): the workflow never passes it.
    debit: { type: "string", default: "6" },
    "en-vol": { type: "string", default: "8" },
    "duree-minutes": { type: "string", default: "300" },
    plafond: { type: "string", default: "40000" },
    // A trial asks this many names at most.
    limite: { type: "string" },
    // Says the day of the observations and stops (the workflow asks before it starts the pass).
    "jour-seulement": { type: "boolean", default: false },
  },
});

/** Names asked in one batch: about five minutes at the pace of the pass. */
const LOT = 1_000;
/** The pace published for the pass, in questions a second: no option goes above it. */
const DEBIT_MAX = 6;

function entier(valeur: string | undefined, nom: string, min: number, max: number): number {
  const n = Number(valeur);
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`--${nom} : un entier de ${min} à ${max}`);
  return n;
}

/** The day's observations, as the plan needs them (read with care: the file comes from a cache). */
function lireObservations(fichier: string) {
  const o = JSON.parse(gunzipSync(readFileSync(fichier)).toString("utf8")) as Record<string, unknown>;
  const date = o.date;
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("observations : jour illisible");
  const paires = <T>(valeur: unknown): [string, T][] =>
    Array.isArray(valeur)
      ? (valeur as unknown[]).filter(
          (p): p is [string, T] => Array.isArray(p) && p.length === 2 && typeof p[0] === "string" && p[1] !== null,
        )
      : [];
  return {
    date,
    // The web names, then the hosts of name servers and mail exchangers (a name that is both is asked once).
    noms: [...paires<{ etat: Etat; chemin?: "quad9" }>(o.noms), ...paires<{ etat: Etat; chemin?: "quad9" }>(o.hotes)],
    // A control without its measure is not one (the file comes from a cache).
    controles: new Map(
      paires<{ mesure: { etat: Etat } }>(o.controleNoms).filter(
        ([, c]) =>
          typeof (c as { mesure?: unknown }).mesure === "object" && (c as { mesure?: unknown }).mesure !== null,
      ),
    ),
    reports: new Map(
      paires<{ le: unknown }>(o.reports).flatMap(([nom, r]) =>
        typeof r.le === "string" ? [[nom, { le: r.le }] as const] : [],
      ),
    ),
  };
}

async function main(): Promise<number> {
  if (o.veille === undefined || o.sortie === undefined) throw new Error("--veille et --sortie sont obligatoires");
  const debit = entier(o.debit, "debit", 1, DEBIT_MAX);
  const enVol = entier(o["en-vol"], "en-vol", 1, 16);
  const duree = entier(o["duree-minutes"], "duree-minutes", 1, 345);
  const plafond = entier(o.plafond, "plafond", 1, 150_000);
  const fichier = path.join(o.veille, "observations.json.gz");
  if (!existsSync(fichier)) {
    console.log("second avis : pas d'observations du jour ; rien à demander.");
    return 0;
  }
  const obs = lireObservations(fichier);
  if (o["jour-seulement"]) {
    console.log(obs.date);
    return 0;
  }
  let noms = nomsAInterroger(obs, obs.date, plafond);
  if (o.limite !== undefined) noms = noms.slice(0, entier(o.limite, "limite", 1, 100_000));
  console.log(
    `second avis : jour ${obs.date}, ${noms.length} noms à demander (au plus ${plafond}), ${debit} questions par seconde.`,
  );
  const debut = Date.now();
  const client = new ClientCadence(new ClientUdp("cloudflare", o.resolveur, 53, 8_000), debit);
  try {
    // By batches: a batch that fails almost whole is a path or a refusal, not names, and the pass stops there (as the
    // fallback of the collection does) instead of asking for hours.
    const echeance = debut + duree * 60_000;
    const reponses = new Map<string, MesureNom>();
    const etats = new Map<string, number>();
    let arret: string | null = null;
    for (let i = 0; i < noms.length && Date.now() < echeance; i += LOT) {
      const lot = noms.slice(i, i + LOT);
      const resultat = await controler(client, lot, [], enVol, echeance);
      let echecs = 0;
      for (const [nom, m] of resultat.noms) {
        etats.set(m.etat, (etats.get(m.etat) ?? 0) + 1);
        // A failed answer is no control (the classification reads it as a missed one): it is not kept.
        if (m.etat === "echec") echecs += 1;
        else reponses.set(nom, m);
      }
      if (lot.length >= 100 && echecs >= 0.9 * lot.length) {
        arret = `${echecs} échecs sur ${lot.length} noms d'un lot : la passe s'arrête`;
        break;
      }
    }
    const secondAvis: SecondAvis = {
      date: obs.date,
      resolveur: RESOLVEUR,
      noms: [...reponses].map(([nom, mesure]) => [nom, { resolveur: RESOLVEUR, mesure }]),
    };
    mkdirSync(o.sortie, { recursive: true });
    writeFileSync(path.join(o.sortie, "second-avis.json.gz"), ecrireSecondAvis(secondAvis));
    const minutes = Math.round((Date.now() - debut) / 60_000);
    console.log(
      `second avis : ${reponses.size} réponses gardées sur ${noms.length} noms demandés en ${minutes} minutes (` +
        `${[...etats].map(([e, n]) => `${e} ${n}`).join(", ")}).${arret === null ? "" : ` ${arret}.`}`,
    );
    return 0;
  } finally {
    client.fermer();
  }
}

main()
  .then((code) => process.exit(code))
  .catch((erreur: unknown) => {
    // Never the secret of anything: the message of the error only.
    console.error(`second avis : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
    process.exit(1);
  });
