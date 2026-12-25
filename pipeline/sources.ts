// Polite downloads from the sources of docs/sources.md (and .claude/rules/data.md): the
// robots.txt of a host is read first, in a request of its own, and obeyed; at least one second between two requests to
// one host; five redirects at most, each one checked against the robots.txt of its host; an identified user agent
// (agentUtilisateur below), without any e-mail address and without any account name. A refusal is a refusal: the
// caller keeps yesterday's copy of the source and says so in etat.json.
import { porteOuverte } from "./citer";

/**
 * The project's addresses in the agent string (CLAUDE.md): the site's method page once the
 * door of the site is open (the variable PORTE, pipeline/citer.ts); until then, the project's repository, which belongs
 * to its own organization and names no person (C3-1): an agent never names a page that answers 404.
 */
export const ADRESSE_DU_PROJET = "https://sovermap.com/methode";
export const ADRESSE_DU_DEPOT = "https://github.com/sovermap/sovermap";

/** The agent string of every download: the project's name, its version and its address; never built from git. */
export const agentUtilisateur = (version: string, env: Readonly<Record<string, string | undefined>> = process.env) =>
  `Sovermap-bot/${version} (+${porteOuverte(env) ? ADRESSE_DU_PROJET : ADRESSE_DU_DEPOT})`;

export type Robots = { regles: { autorise: boolean; chemin: string }[]; delaiSecondes: number | null };

/** The rules of the robots.txt that apply to our agent: the group « Sovermap-bot » if any, else « * ». */
export function lireRobots(texte: string, agent = "sovermap-bot"): Robots {
  type Groupe = { agents: string[]; regles: { autorise: boolean; chemin: string }[]; delai: number | null };
  const groupes: Groupe[] = [];
  let courant: Groupe | null = null;
  let dernierEtaitAgent = false;
  for (const brute of texte.split(/\r?\n/)) {
    const ligne = brute.replace(/#.*$/, "").trim();
    if (ligne === "") continue;
    const deux = ligne.indexOf(":");
    if (deux < 0) continue;
    const cle = ligne.slice(0, deux).trim().toLowerCase();
    const valeur = ligne.slice(deux + 1).trim();
    if (cle === "user-agent") {
      if (courant === null || !dernierEtaitAgent) {
        courant = { agents: [], regles: [], delai: null };
        groupes.push(courant);
      }
      courant.agents.push(valeur.toLowerCase());
      dernierEtaitAgent = true;
      continue;
    }
    dernierEtaitAgent = false;
    if (courant === null) continue;
    if (cle === "allow" || cle === "disallow") {
      if (valeur !== "" || cle === "allow") courant.regles.push({ autorise: cle === "allow", chemin: valeur });
    } else if (cle === "crawl-delay") {
      const d = Number(valeur);
      if (Number.isFinite(d) && d >= 0) courant.delai = d;
    }
  }
  const pour = (nom: string) => groupes.filter((g) => g.agents.some((a) => a === nom));
  const choisis = pour(agent).length > 0 ? pour(agent) : pour("*");
  return {
    regles: choisis.flatMap((g) => g.regles),
    delaiSecondes: choisis.map((g) => g.delai).find((d) => d !== null) ?? null,
  };
}

/**
 * RFC 9309 path matching without any regular expression (a robots.txt is data, and a crafted rule must never make a
 * matcher backtrack for ever): « * » matches any sequence, a final « $ » anchors the end, otherwise the rule is a
 * prefix. The classic two-pointer wildcard match: at most |rule| × |path| steps.
 */
export function correspond(regle: string, chemin: string): boolean {
  const ancree = regle.endsWith("$");
  const motif = ancree ? regle.slice(0, -1) : `${regle}*`;
  let i = 0;
  let j = 0;
  let etoile = -1;
  let reprise = 0;
  while (j < chemin.length) {
    if (i < motif.length && motif[i] === "*") {
      etoile = i;
      i += 1;
      reprise = j;
    } else if (i < motif.length && motif[i] === chemin[j]) {
      i += 1;
      j += 1;
    } else if (etoile >= 0) {
      i = etoile + 1;
      reprise += 1;
      j = reprise;
    } else {
      return false;
    }
  }
  while (i < motif.length && motif[i] === "*") i += 1;
  return i === motif.length;
}

/** RFC 9309: the longest matching rule wins; on a tie, « allow » wins; no matching rule: allowed. */
export function autorise(robots: Robots, chemin: string): boolean {
  let meilleure: { autorise: boolean; longueur: number } | null = null;
  for (const r of robots.regles) {
    if (r.chemin === "") continue;
    if (!correspond(r.chemin, chemin)) continue;
    const longueur = r.chemin.length;
    if (meilleure === null || longueur > meilleure.longueur || (longueur === meilleure.longueur && r.autorise)) {
      meilleure = { autorise: r.autorise, longueur };
    }
  }
  return meilleure?.autorise ?? true;
}

export type Reponse = { url: string; statut: number; entetes: Headers; corps: Buffer };

export class RefusRobots extends Error {}

/** An error that another try would not change (an address that is not https, a redirect without an address or without end). */
export class ErreurDefinitive extends Error {}

/** What a redirect to another host must not carry: the credentials of the host asked for (as the standard fetch does). */
const EN_TETES_D_IDENTIFICATION = new Set(["authorization", "cookie", "proxy-authorization"]);
const sansIdentification = (entetes: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(entetes).filter(([nom]) => !EN_TETES_D_IDENTIFICATION.has(nom.toLowerCase())));

/** A robots.txt larger than this is refused (RFC 9309 asks a crawler to read 500 KiB at least; none comes near it). */
const TAILLE_MAX_ROBOTS = 512 * 1024;

/** One polite downloader for a whole collection: it remembers each host's robots.txt and last request. */
export class Telechargeur {
  readonly #robots = new Map<string, Promise<Robots>>();
  readonly #derniere = new Map<string, number>();
  readonly #agent: string;
  readonly #fetch: typeof fetch;
  readonly #dormir: (ms: number) => Promise<void>;

  readonly #tailleMax: number;
  readonly #delaiMs: number;
  readonly #espacementMs: number;

  constructor(options: {
    agent: string;
    fetch?: typeof fetch;
    dormir?: (ms: number) => Promise<void>;
    /** A body larger than this is refused as it arrives (300 MiB by default). */
    tailleMax?: number;
    /** Time limit of one request (5 minutes by default). */
    delaiMs?: number;
    /** Time between two requests to one host: a second at least. */
    espacementMs?: number;
  }) {
    this.#agent = options.agent;
    this.#tailleMax = options.tailleMax ?? 300 * 1024 * 1024;
    this.#delaiMs = options.delaiMs ?? 5 * 60 * 1000;
    this.#espacementMs = Math.max(1000, options.espacementMs ?? 0);
    this.#fetch = options.fetch ?? fetch;
    this.#dormir = options.dormir ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  }

  /**
   * At least one second (or the host's Crawl-delay, if longer) between two requests to one host. The slot is reserved
   * before the wait: requests asked at once (a reader that asks several ranges together) get one slot each, a spacing
   * apart, never the same.
   */
  async #attendre(hote: string, delaiSecondes: number | null): Promise<void> {
    const espacement = Math.max(this.#espacementMs, (delaiSecondes ?? 0) * 1000);
    const prevue = Math.max(Date.now(), (this.#derniere.get(hote) ?? 0) + espacement);
    this.#derniere.set(hote, prevue);
    const attente = prevue - Date.now();
    if (attente > 0) await this.#dormir(attente);
  }

  /** A host's robots.txt, read once: requests asked at once wait for the same reading (never two). */
  #robotsDe(url: URL, delaiMs: number): Promise<Robots> {
    const connu = this.#robots.get(url.host);
    if (connu) return connu;
    const lecture = this.#lireRobots(url, delaiMs);
    this.#robots.set(url.host, lecture);
    // A reading that failed is not kept: the next request tries again (as before the reading was shared).
    lecture.catch(() => this.#robots.delete(url.host));
    return lecture;
  }

  async #lireRobots(url: URL, delaiMs: number): Promise<Robots> {
    await this.#attendre(url.host, null);
    const reponse = await this.#fetch(`${url.protocol}//${url.host}/robots.txt`, {
      headers: { "user-agent": this.#agent },
      redirect: "follow",
      signal: AbortSignal.timeout(delaiMs),
    });
    // The redirects of a robots.txt are followed (RFC 9309), but never to plain http: the rules would come from the wire.
    if (reponse.url !== "" && !reponse.url.startsWith("https://")) {
      await reponse.body?.cancel();
      throw new Error(`robots.txt redirigé hors https : ${url.host}`);
    }
    // RFC 9309: an unreachable robots.txt (4xx) allows everything; a server error (5xx) forbids everything.
    if (reponse.status >= 500) {
      await reponse.body?.cancel();
      return { regles: [{ autorise: false, chemin: "/" }], delaiSecondes: null };
    }
    if (!reponse.ok) {
      await reponse.body?.cancel();
      return { regles: [], delaiSecondes: null };
    }
    try {
      return lireRobots((await this.#corps(reponse, TAILLE_MAX_ROBOTS)).toString("utf8"));
    } catch (erreur) {
      throw new Error(`robots.txt de ${url.host} : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
    }
  }

  /** The body, read piece by piece: refused as soon as it is, or says it will be, larger than the limit. */
  async #corps(reponse: Response, limite: number = this.#tailleMax): Promise<Buffer> {
    const annonce = Number(reponse.headers.get("content-length") ?? "0");
    if (annonce > limite) {
      await reponse.body?.cancel();
      throw new Error(`fichier trop grand : ${annonce} octets annoncés`);
    }
    if (reponse.body === null) return Buffer.alloc(0);
    const morceaux: Uint8Array[] = [];
    let total = 0;
    const lecteur = reponse.body.getReader();
    for (;;) {
      const { done, value } = await lecteur.read();
      if (done) break;
      total += value.byteLength;
      if (total > limite) {
        await lecteur.cancel();
        throw new Error(`fichier trop grand : plus de ${limite} octets`);
      }
      morceaux.push(value);
    }
    return Buffer.concat(morceaux);
  }

  /** A GET that obeys robots.txt at every hop (5 redirects at most). `delaiMs`: the time limit of each of its requests. */
  async obtenir(
    adresse: string,
    entetes: Record<string, string> = {},
    delaiMs: number = this.#delaiMs,
  ): Promise<Reponse> {
    let url = new URL(adresse);
    // The caller's headers go to the host it asked for; the host of a redirect gets them too, except the credentials (a range
    // or an accept stays: the files of the directory are asked by ranges, on the CDN a redirect leads to).
    const hoteDemande = url.host;
    for (let saut = 0; saut <= 5; saut += 1) {
      if (url.protocol !== "https:") throw new ErreurDefinitive(`adresse non https refusée : ${url.host}`);
      const robots = await this.#robotsDe(url, delaiMs);
      if (!autorise(robots, url.pathname + url.search))
        throw new RefusRobots(`${url.host}${url.pathname} : interdit par robots.txt`);
      await this.#attendre(url.host, robots.delaiSecondes);
      const reponse = await this.#fetch(url, {
        headers: { "user-agent": this.#agent, ...(url.host === hoteDemande ? entetes : sansIdentification(entetes)) },
        redirect: "manual",
        signal: AbortSignal.timeout(delaiMs),
      });
      if (reponse.status >= 300 && reponse.status < 400) {
        const suivante = reponse.headers.get("location");
        if (suivante === null) throw new ErreurDefinitive(`redirection sans adresse : ${url.host}`);
        url = new URL(suivante, url);
        continue;
      }
      return {
        url: url.toString(),
        statut: reponse.status,
        entetes: reponse.headers,
        corps: await this.#corps(reponse),
      };
    }
    throw new ErreurDefinitive(`plus de 5 redirections : ${adresse}`);
  }
}
