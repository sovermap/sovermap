// The files the collection downloads (docs/sources.md: each one is « retenue » or « retenue en contrôle seulement »),
// politely (sources.ts: robots.txt first, one second per host, an identified agent), with the last copy as a
// fallback (plan § 13.4): a source that fails keeps its last copy, said in etat.json with that copy's date; with no
// copy at all, the source is « en échec » and the layers it feeds say so.
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { lireDila } from "./dila";
import { gunzipBorne } from "./gzip";
import { FOURNISSEURS, lireFichier } from "./plages-fournisseurs";
import { LISTES_DES_RELAIS, lireListeDeRelais } from "./plages-relais";
import { ErreurDefinitive, RefusRobots, type Telechargeur } from "./sources";
import { type IndexCommunes, lireListeCommunes, SANS_SIRENS, type Sirens, sirensDe } from "./territoires";
import { lireZip } from "./zip";

export type Source = {
  id: string;
  fiche: number;
  url: string;
  frequence: "jour" | "semaine";
  /** A file of a few kilobytes: it comes at once or not today. A shorter time limit, one more try, no third one. */
  petite?: true;
  /**
   * Throws when the body is not what the source gives (an error page served with status 200, a cut file): the
   * download then counts as failed, and yesterday's copy serves (plan § 13.4). Nothing malformed reaches the day.
   */
  verifier?: (corps: Buffer) => void;
};

/** A gzip file that opens and is not empty. */
const gzip = (corps: Buffer): void => {
  if (gunzipBorne(corps).length === 0) throw new Error("fichier gzip vide");
};
/** The Référentiel of the DILA: a zip that holds its JSON file of services. */
const archiveDila = (corps: Buffer): void => {
  const [nom, contenu] = [...lireZip(corps, (n) => n.endsWith(".json")).entries()][0] ?? [];
  if (nom === undefined || contenu === undefined) throw new Error("aucun fichier JSON dans l'archive");
  lireDila(contenu.toString("utf8"), nom);
};
/** A delegation file of a registry: lines « registry|country|asn|… ». */
const delegations = (corps: Buffer): void => {
  if (!/^[a-z]+\|[A-Z]{2}\|asn\|/m.test(corps.toString("latin1"))) throw new Error("aucune ligne d'AS");
};

/** The list of the communes with their SIREN (card 51): complete enough, or the last copy serves. */
const listeCommunes = (corps: Buffer): void => {
  lireListeCommunes(JSON.parse(corps.toString("utf8")) as unknown);
};

const RIR = (id: string, url: string): Source => ({
  id: `rir-${id}`,
  fiche: 21,
  url,
  frequence: "jour",
  verifier: delegations,
});

export const SOURCES: readonly Source[] = [
  {
    id: "dila",
    fiche: 4,
    url: "https://echanges.dila.gouv.fr/OPENDATA/RefOrgaAdminEtat/FluxAnneeCourante/dila_refOrga_admin_Etat_fr_latest.zip",
    frequence: "jour",
    verifier: archiveDila,
  },
  {
    id: "ris-ipv4",
    fiche: 19,
    url: "https://www.ris.ripe.net/dumps/riswhoisdump.IPv4.gz",
    frequence: "jour",
    verifier: gzip,
  },
  {
    id: "ris-ipv6",
    fiche: 19,
    url: "https://www.ris.ripe.net/dumps/riswhoisdump.IPv6.gz",
    frequence: "jour",
    verifier: gzip,
  },
  RIR("ripencc", "https://ftp.ripe.net/pub/stats/ripencc/delegated-ripencc-extended-latest"),
  RIR("arin", "https://ftp.arin.net/pub/stats/arin/delegated-arin-extended-latest"),
  RIR("apnic", "https://ftp.apnic.net/stats/apnic/delegated-apnic-extended-latest"),
  RIR("lacnic", "https://ftp.lacnic.net/pub/stats/lacnic/delegated-lacnic-extended-latest"),
  RIR("afrinic", "https://ftp.afrinic.net/pub/stats/afrinic/delegated-afrinic-extended-latest"),
  {
    id: "ripe-aut-num",
    fiche: 22,
    url: "https://ftp.ripe.net/ripe/dbase/split/ripe.db.aut-num.gz",
    frequence: "semaine",
    verifier: gzip,
  },
  {
    id: "ripe-organisation",
    fiche: 22,
    url: "https://ftp.ripe.net/ripe/dbase/split/ripe.db.organisation.gz",
    frequence: "semaine",
    verifier: gzip,
  },
  // The ranges that the relays (CDN, security relays) publish as their own (pipeline/plages-relais.ts).
  ...LISTES_DES_RELAIS.map((l): Source => ({
    id: l.source,
    fiche: 27,
    url: l.url,
    frequence: l.frequence,
    petite: true,
    verifier: (corps) => {
      lireListeDeRelais(l, corps.toString("utf8"));
    },
  })),
  // Read once a week (its identifiers change with the communes), never republished (no written licence, card 51).
  {
    id: "communes-siren",
    fiche: 51,
    url: "https://geo.api.gouv.fr/communes?fields=nom,code,siren,codeEpci,codeDepartement&format=json",
    frequence: "semaine",
    verifier: listeCommunes,
  },
  // The ranges a provider publishes as its own networks (pipeline/plages-fournisseurs.ts): read once a week, since the
  // files change at most weekly, and never republished (no written licence, cards 80 and following).
  ...FOURNISSEURS.map((f): Source => ({
    id: f.source,
    fiche: f.fiche,
    url: f.url,
    frequence: "semaine",
    verifier: (corps) => {
      lireFichier(f, corps);
    },
  })),
];

export type EtatSource = {
  id: string;
  fiche: number;
  url: string;
  etat: "du jour" | "de la semaine" | "de la veille" | "relevé manuel" | "en échec";
  /** The copy's date: its Last-Modified header, else the day it was downloaded. */
  date: string | null;
  /** When the copy was last read at its producer (or taken from the project's own survey); null without a copy. */
  lue: string | null;
  octets: number;
  sha256: string | null;
};

type Meta = { date: string; telecharge: string; octets: number; sha256: string };

const AU_PLUS = 300 * 1024 * 1024;
const JOUR = 24 * 60 * 60 * 1000;

/**
 * A source surveyed by hand (IPtoASN, whose files are closed to robots, docs/sources.md card 18): the project's copy,
 * dated by its survey (`<name>-AAAA-MM-JJ.<ext>`), reaches the runners through a release of the repository and is put
 * among the day's sources; never downloaded from its producer by the collection.
 */
export function releverManuel(
  travail: string,
  id: string,
  fiche: number,
  fichier: string,
  maintenant: Date,
): EtatSource {
  const releve = /-(\d{4}-\d{2}-\d{2})\.[a-z.]+$/.exec(path.basename(fichier))?.[1];
  if (releve === undefined) throw new Error(`${fichier} : nom sans date de relevé (-AAAA-MM-JJ)`);
  const corps = readFileSync(fichier);
  const dossier = path.join(travail, "sources");
  mkdirSync(dossier, { recursive: true });
  const meta: Meta = {
    date: `${releve}T00:00:00.000Z`,
    telecharge: maintenant.toISOString(),
    octets: corps.length,
    sha256: createHash("sha256").update(corps).digest("hex"),
  };
  writeFileSync(path.join(dossier, id), corps);
  writeFileSync(path.join(dossier, `${id}.meta.json`), `${JSON.stringify(meta)}\n`);
  return {
    id,
    fiche,
    url: `relevé manuel du ${releve}`,
    etat: "relevé manuel",
    date: meta.date,
    lue: meta.telecharge,
    octets: meta.octets,
    sha256: meta.sha256,
  };
}

/** A response that is not a 200: the status tells whether trying again can help. */
class ReponseHttp extends Error {
  constructor(
    readonly statut: number,
    /** What the server asked for before the next try (Retry-After), in milliseconds, or null. */
    readonly attenteDemandeeMs: number | null = null,
  ) {
    super(`HTTP ${statut}`);
  }
}

/** The wait that a Retry-After header asks for (seconds, or a date), in milliseconds; null when there is none or it does not read. */
export function attenteDemandee(valeur: string | null, maintenantMs: number): number | null {
  if (valeur === null) return null;
  const texte = valeur.trim();
  if (/^\d{1,7}$/.test(texte)) return Number(texte) * 1000;
  const date = Date.parse(texte);
  return Number.isNaN(date) ? null : Math.max(0, date - maintenantMs);
}

/** Three tries at most, 30 s then 2 min apart: a registry's server that is slow or busy for a moment is not a failed day. */
const ATTENTES_MS: readonly number[] = [30_000, 120_000];

/** The time limit of one request for a small file: the downloader's own is made for the hundreds of megabytes of RIS. */
const DELAI_D_UNE_PETITE_MS = 45_000;

/**
 * Can another try help? A refusal by robots.txt or a client error (a file that moved, a forbidden address) will answer
 * the same; a timeout, a dropped connection, a busy server (5xx, 408, 429) may not, and a cut or malformed body may be
 * a download that was interrupted.
 */
const reessayable = (e: unknown): boolean => {
  if (e instanceof RefusRobots || e instanceof ErreurDefinitive) return false;
  if (e instanceof ReponseHttp) return e.statut >= 500 || e.statut === 408 || e.statut === 429;
  return true;
};

/** The waits of all the tries of the phase, together, stop at about this: a source that hangs does not hold the day. */
const BUDGET_DES_ATTENTES_MS = 12 * 60_000;

/** What went wrong, in a few words for the collection's log: a status, a timeout, the network's code or the check's message. */
function raisonDe(e: unknown): string {
  if (e instanceof ReponseHttp) return e.message;
  if (e instanceof RefusRobots) return "interdit par robots.txt";
  if (e instanceof Error) {
    if (e.name === "TimeoutError" || e.name === "AbortError") return "délai dépassé";
    const code = (e.cause as { code?: unknown } | undefined)?.code;
    return typeof code === "string" ? code : e.message.slice(0, 120);
  }
  return "erreur inconnue";
}

export type OptionsTelechargement = {
  /** Waits between two tries, in milliseconds (a try more than there are waits is not made). */
  attentesMs?: readonly number[];
  /** When this long has passed since the phase began (tries, timeouts and waits), no source is asked again. */
  budgetMs?: number;
  pause?: (ms: number) => Promise<void>;
  /** A line of the collection's log for each failed try: the source, the try and the reason. */
  rapport?: (ligne: string) => void;
};

/**
 * Downloads every source into `travail/sources/` (a file and its `.meta.json`). `veille` is the folder of the last
 * successful collection (its `sources/`), used for the weekly files that are still fresh and as the fallback. A source
 * that fails for a reason that may pass is asked again after a wait, and each failed try is told with its reason.
 */
export async function telechargerSources(
  telechargeur: Telechargeur,
  travail: string,
  veille: string | null,
  maintenant: Date,
  sources: readonly Source[] = SOURCES,
  options: OptionsTelechargement = {},
): Promise<EtatSource[]> {
  const attentes = options.attentesMs ?? ATTENTES_MS;
  const pause = options.pause ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const budget = options.budgetMs ?? BUDGET_DES_ATTENTES_MS;
  const debut = Date.now();
  const dossier = path.join(travail, "sources");
  mkdirSync(dossier, { recursive: true });
  const etats: EtatSource[] = [];
  for (const s of sources) {
    const cible = path.join(dossier, s.id);
    const ancienne = veille === null ? null : path.join(veille, "sources", s.id);
    const metaAncienne: Meta | null =
      ancienne !== null && existsSync(`${ancienne}.meta.json`)
        ? (JSON.parse(readFileSync(`${ancienne}.meta.json`, "utf8")) as Meta)
        : null;
    const reprendre = (etat: EtatSource["etat"]) => {
      if (ancienne === null || metaAncienne === null || !existsSync(ancienne)) return false;
      // The same folder may serve as today's and yesterday's (a local trial): the copy is then already in place.
      if (path.resolve(ancienne) !== path.resolve(cible)) {
        copyFileSync(ancienne, cible);
        copyFileSync(`${ancienne}.meta.json`, `${cible}.meta.json`);
      }
      etats.push({
        ...s,
        etat,
        date: metaAncienne.date,
        lue: metaAncienne.telecharge,
        octets: metaAncienne.octets,
        sha256: metaAncienne.sha256,
      });
      return true;
    };
    if (
      s.frequence === "semaine" &&
      metaAncienne !== null &&
      maintenant.getTime() - Date.parse(metaAncienne.telecharge) < 6.5 * JOUR &&
      reprendre("de la semaine")
    ) {
      continue;
    }
    for (let essai = 1; ; essai += 1) {
      try {
        const r = await telechargeur.obtenir(s.url, {}, s.petite === true ? DELAI_D_UNE_PETITE_MS : undefined);
        if (r.statut !== 200)
          throw new ReponseHttp(r.statut, attenteDemandee(r.entetes.get("retry-after"), maintenant.getTime()));
        if (r.corps.length === 0 || r.corps.length > AU_PLUS) throw new Error(`taille ${r.corps.length}`);
        try {
          s.verifier?.(r.corps);
        } catch (e) {
          // A file that does not read is what the provider serves now, not a download that was cut: asked again, it says the same.
          throw new ErreurDefinitive(e instanceof Error ? e.message : String(e));
        }
        const derniere = r.entetes.get("last-modified");
        const meta: Meta = {
          date:
            derniere && !Number.isNaN(Date.parse(derniere))
              ? new Date(derniere).toISOString()
              : maintenant.toISOString(),
          telecharge: maintenant.toISOString(),
          octets: r.corps.length,
          sha256: createHash("sha256").update(r.corps).digest("hex"),
        };
        writeFileSync(cible, r.corps);
        writeFileSync(`${cible}.meta.json`, `${JSON.stringify(meta)}\n`);
        etats.push({
          ...s,
          etat: "du jour",
          date: meta.date,
          lue: meta.telecharge,
          octets: meta.octets,
          sha256: meta.sha256,
        });
        break;
      } catch (e) {
        const attente = s.petite === true && essai > 1 ? undefined : attentes[essai - 1];
        // The server's own request for a longer wait than ours is respected as « not today »; and the phase has its budget.
        const demande = e instanceof ReponseHttp ? e.attenteDemandeeMs : null;
        const encore =
          attente !== undefined &&
          reessayable(e) &&
          (demande === null || demande <= attente) &&
          Date.now() - debut + attente <= budget;
        options.rapport?.(
          `source ${s.id} : essai ${essai}, ${raisonDe(e)}${encore ? `, nouvel essai dans ${Math.round(attente / 1000)} s` : ""}`,
        );
        if (encore) {
          await pause(attente);
          continue;
        }
        if (!reprendre("de la veille"))
          etats.push({ ...s, etat: "en échec", date: null, lue: null, octets: 0, sha256: null });
        break;
      }
    }
  }
  return etats;
}

/**
 * The communes' SIREN of the day, from the copy among the day's sources. Without one (the download failed and no last
 * copy serves), or with a copy that does not read, none: a town hall's commune is then found by its name and postcode
 * only, and the source is said « en échec » among the day's readings.
 */
export function sirensDuJour(travail: string, etats: EtatSource[], index: IndexCommunes): Sirens {
  const etat = etats.find((e) => e.id === "communes-siren");
  if (etat === undefined || etat.etat === "en échec") return SANS_SIRENS;
  try {
    const corps = readFileSync(path.join(travail, "sources", etat.id), "utf8");
    return sirensDe(lireListeCommunes(JSON.parse(corps) as unknown), index);
  } catch {
    Object.assign(etat, { etat: "en échec", date: null, octets: 0, sha256: null });
    return SANS_SIRENS;
  }
}
