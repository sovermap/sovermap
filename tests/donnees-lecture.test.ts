// Tests of the site's reading of the data (lib/donnees/lecture.ts): a made-up branch « donnees », no network,
// a made-up account name, and a stand-in for Next's data cache.
import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { jsonStable } from "@/pipeline/publication";
import {
  adresseDonnees,
  compteDonnees,
  ATTENTE_MS,
  DUREE_ETAT_S,
  LecteurDonnees,
  lireEtatPublie,
  type Memoriser,
} from "@/lib/donnees/lecture";

const COMPTE = "compte-exemple";
const OUVERT = { SITE_PUBLIC: "open", SOVERMAP_GITHUB_OWNER: COMPTE };
const RACINE = `https://raw.githubusercontent.com/${COMPTE}/sovermap/donnees/`;
const DUREE_ETAT_MS = DUREE_ETAT_S * 1000;
const DEBUT = Date.UTC(2026, 10, 22, 6);
const sha = (texte: string) => createHash("sha256").update(texte, "utf8").digest("hex");

/** A made-up branch « donnees »: a path gives a body, an HTTP code or a network error; every read is recorded. */
function github() {
  const fichiers = new Map<string, string | number | Error>();
  const lus: string[] = [];
  const agents: string[] = [];
  const lire = (async (entree: string | URL | Request, init?: RequestInit) => {
    const chemin = String(entree).replace(RACINE, "");
    lus.push(chemin);
    agents.push(new Headers(init?.headers).get("User-Agent") ?? "");
    const fichier = fichiers.get(chemin);
    if (fichier instanceof Error) throw fichier;
    if (fichier === undefined) return new Response("Not Found", { status: 404 });
    if (typeof fichier === "number") return new Response("", { status: fichier });
    return new Response(fichier, { status: 200 });
  }) as typeof fetch;
  return { fichiers, lus, agents, fetch: lire, combien: (chemin: string) => lus.filter((l) => l === chemin).length };
}
type GitHub = ReturnType<typeof github>;

/** A published state: etat.json → noms/ab/sommes.json → noms/ab/cd.json, and an aggregate. */
function publier(
  g: GitHub,
  date: string,
  contenu: unknown = { nom: "www.d0.example" },
  { jours = 1, sansFragment = false }: { jours?: number; sansFragment?: boolean } = {},
) {
  const fragment = JSON.stringify([contenu]);
  const table = JSON.stringify(sansFragment ? {} : { "cd.json": sha(fragment) });
  const chiffres = JSON.stringify({ domaines: 1 });
  const sommes = { "noms/ab/sommes.json": sha(table), "agregats/chiffres.json": sha(chiffres) };
  g.fichiers.set("etat.json", JSON.stringify({ statut: "preparation", date, jours, sommes }));
  g.fichiers.set("noms/ab/sommes.json", table);
  if (sansFragment) g.fichiers.delete("noms/ab/cd.json");
  else g.fichiers.set("noms/ab/cd.json", fragment);
  g.fichiers.set("agregats/chiffres.json", chiffres);
  return { fragment };
}

/** No shared cache: every call reads GitHub (the memory of the reader alone). */
const direct: Memoriser = (f) => f;

/** A stand-in for Next's data cache: a fresh entry is served; a stale one is served while read again, kept on failure. */
function partage(horloge: { t: number }) {
  const entrees = new Map<string, { valeur: unknown; a: number }>();
  const memoriser: Memoriser =
    (f, cle, { revalidate }) =>
    async (...args) => {
      const k = JSON.stringify([cle, args]);
      const entree = entrees.get(k);
      if (entree === undefined) {
        const valeur = await f(...args);
        entrees.set(k, { valeur: structuredClone(valeur), a: horloge.t });
        return valeur;
      }
      if (revalidate !== false && horloge.t - entree.a >= revalidate * 1000) {
        try {
          entrees.set(k, { valeur: structuredClone(await f(...args)), a: horloge.t });
        } catch {
          // Next keeps the stale entry when its revalidation fails.
        }
      }
      return structuredClone(entree.valeur) as Awaited<ReturnType<typeof f>>;
    };
  return { entrees, memoriser };
}

type Options = {
  env?: Record<string, string>;
  memoriser?: Memoriser;
  horloge?: { t: number };
  fichiers?: number;
  exiger?: boolean;
  revision?: string;
};

function lecteur(g: GitHub, options: Options = {}) {
  const journal: string[] = [];
  const horloge = options.horloge ?? { t: DEBUT };
  const l = new LecteurDonnees({
    fetch: g.fetch,
    maintenant: () => horloge.t,
    env: options.env ?? OUVERT,
    journal: (ligne) => journal.push(ligne),
    memoriser: options.memoriser ?? direct,
    ...(options.fichiers === undefined ? {} : { fichiersEnMemoire: options.fichiers }),
    ...(options.exiger === undefined ? {} : { exiger: options.exiger }),
    ...(options.revision === undefined ? {} : { revision: options.revision }),
  });
  return { l, journal, horloge };
}

describe("the site's reading of the data", () => {
  it("reads nothing at all behind the closed door", async () => {
    for (const env of [{ SOVERMAP_GITHUB_OWNER: COMPTE }, { SITE_PUBLIC: "Open", SOVERMAP_GITHUB_OWNER: COMPTE }]) {
      const g = github();
      publier(g, "2026-11-22");
      const { l, journal } = lecteur(g, { env });
      expect(await l.etat()).toEqual({ statut: "porte fermée" });
      expect(await l.fichier("noms/ab/cd.json")).toEqual({ statut: "porte fermée" });
      expect(await l.fichier("../etat.json")).toEqual({ statut: "porte fermée" });
      expect(g.lus).toEqual([]);
      expect(journal).toEqual([]);
    }
  });

  it("takes the account from the configuration, and reads only data paths", async () => {
    expect(adresseDonnees("etat.json", OUVERT)).toBe(`${RACINE}etat.json`);
    expect(adresseDonnees("noms/ab/cd.1.json", OUVERT)).toBe(`${RACINE}noms/ab/cd.1.json`);
    // A deployment built from a publication reads that very commit, which never changes.
    expect(adresseDonnees("etat.json", OUVERT, "a".repeat(40))).toBe(
      RACINE.replace("/donnees/", `/${"a".repeat(40)}/`) + "etat.json",
    );
    expect(adresseDonnees("etat.json", OUVERT, "main")).toBe(`${RACINE}etat.json`);
    for (const chemin of ["../etat.json", "noms/../etat.json", "Etat.json", "etat.txt", "/etat.json", "noms/ab/"]) {
      expect(adresseDonnees(chemin, OUVERT)).toBeNull();
    }
    for (const compte of ["a/b", "-a", "a.b", "a".repeat(40)]) {
      expect(adresseDonnees("etat.json", { ...OUVERT, SOVERMAP_GITHUB_OWNER: compte })).toBeNull();
    }
    // No account configured (or an empty one): the project's organization publishes the data.
    for (const env of [{ SITE_PUBLIC: "open" }, { SITE_PUBLIC: "open", SOVERMAP_GITHUB_OWNER: " " }]) {
      expect(compteDonnees(env)).toBe("sovermap");
      expect(adresseDonnees("etat.json", env)).toBe(
        "https://raw.githubusercontent.com/sovermap/sovermap/donnees/etat.json",
      );
    }
  });

  it("reads nothing for a malformed account, and logs the failure once", async () => {
    const g = github();
    publier(g, "2026-11-22");
    const { l, journal } = lecteur(g, { env: { SITE_PUBLIC: "open", SOVERMAP_GITHUB_OWNER: "a/b" } });
    expect(await l.etat()).toEqual({ statut: "indisponible" });
    expect(await l.fichier("noms/ab/cd.json")).toEqual({ statut: "indisponible" });
    expect(g.lus).toEqual([]);
    expect(journal).toEqual(["donnees : lecture en échec (etat.json : configuration)"]);
  });

  it("names the account in the shared cache's keys by a fingerprint only", () => {
    const g = github();
    const cles: string[][] = [];
    const releve: Memoriser = (f, cle) => {
      cles.push(cle);
      return f;
    };
    for (const compte of [COMPTE, "autre-compte"]) {
      new LecteurDonnees({
        fetch: g.fetch,
        maintenant: () => DEBUT,
        env: { ...OUVERT, SOVERMAP_GITHUB_OWNER: compte },
        journal: () => undefined,
        memoriser: releve,
      });
    }
    // Four shared entries per function (etat.json, the state of each day, the files, the files published apart), for each of the two accounts.
    expect(cles).toHaveLength(8);
    for (const cle of cles) {
      expect(cle.join(" ")).not.toContain("compte");
      expect(cle.at(-1)).toMatch(/^[0-9a-f]{16}$/);
    }
    expect(cles[0]?.at(-1)).not.toBe(cles[4]?.at(-1));
  });

  it("reads etat.json at most every five minutes, as Sovermap-bot", async () => {
    const g = github();
    publier(g, "2026-11-22");
    const { l, horloge } = lecteur(g);
    expect(await l.etat()).toMatchObject({ statut: "ok", date: "2026-11-22" });
    horloge.t += DUREE_ETAT_MS - 60_000;
    await l.etat();
    expect(g.combien("etat.json")).toBe(1);
    horloge.t += 60_000;
    await l.etat();
    expect(g.combien("etat.json")).toBe(2);
    expect(g.agents[0]).toMatch(/^Sovermap-bot\/\d+\.\d+\.\d+ \(\+https:\/\/sovermap\.com\/methode\)$/);
  });

  // A page made at its first visit took the shortest lifetime of what it read: five minutes, though a deployment reads
  // one commit of « donnees », which never changes. Next made it anew every five minutes for as long as it was visited.
  it("never reads again what it read at a commit: a page made at a visit is kept until the next deployment", async () => {
    const g = github();
    publier(g, "2026-11-22");
    const revision = "a".repeat(40);
    const auCommit = ((entree: string | URL | Request, init?: RequestInit) => {
      expect(String(entree)).toContain(`/sovermap/${revision}/`);
      return g.fetch(String(entree).replace(`/${revision}/`, "/donnees/"), init);
    }) as typeof fetch;
    const horloge = { t: DEBUT };
    const { memoriser } = partage(horloge);
    const durees: (number | false)[] = [];
    const releve: Memoriser = (f, cle, options) => {
      durees.push(options.revalidate);
      return memoriser(f, cle, options);
    };
    const { l } = lecteur({ ...g, fetch: auCommit }, { memoriser: releve, horloge, revision });
    expect(durees).toEqual([false, false, false, false]);
    expect(await l.etat()).toMatchObject({ statut: "ok", date: "2026-11-22" });
    horloge.t += 30 * 24 * 3600 * 1000;
    expect(await l.etat()).toMatchObject({ statut: "ok", date: "2026-11-22" });
    // Another instance of the function, with nothing in memory: the shared copy is enough.
    const autre = lecteur({ ...g, fetch: auCommit }, { memoriser, horloge, revision });
    expect(await autre.l.etat()).toMatchObject({ statut: "ok", date: "2026-11-22" });
    expect(g.combien("etat.json")).toBe(1);
    // Without a whole commit, the branch: read again after five minutes.
    durees.length = 0;
    lecteur(g, { memoriser: releve, horloge, revision: "abc1234" });
    expect(durees[0]).toBe(DUREE_ETAT_S);
  });

  // A page rendered after a publication carried the day before's collection, because the
  // shared cache serves an entry past its lifetime once more while it reads it again, and the CDN kept that page.
  it("serves the new day to the first page rendered after the shared copy's lifetime, with no later visit needed", async () => {
    const g = github();
    publier(g, "2026-11-21");
    const horloge = { t: DEBUT };
    const { entrees, memoriser } = partage(horloge);
    // The reader of one function instance, then another one, which has nothing in memory: both go through the shared cache.
    const premier = lecteur(g, { memoriser, horloge });
    expect(await premier.l.etat()).toMatchObject({ statut: "ok", date: "2026-11-21" });
    // The publication of the next day; two hours without a single visit, the shared copy is far past its lifetime.
    publier(g, "2026-11-22");
    horloge.t += 2 * 3600 * 1000;
    const autre = lecteur(g, { memoriser, horloge });
    expect(entrees.size).toBeGreaterThan(0);
    expect(await autre.l.etat()).toMatchObject({ statut: "ok", date: "2026-11-22" });
    // And the same instance, five minutes after the first read of that day, reads it again for the next day.
    publier(g, "2026-11-23");
    horloge.t += DUREE_ETAT_MS;
    expect(await autre.l.etat()).toMatchObject({ statut: "ok", date: "2026-11-23" });
    // A failing GitHub leaves the copy that was read well, asked again a minute later (nothing else changes).
    g.fichiers.set("etat.json", 503);
    horloge.t += DUREE_ETAT_MS;
    expect(await autre.l.etat()).toMatchObject({ statut: "ok", date: "2026-11-23" });
    expect(autre.journal.length).toBeGreaterThan(0);
  });

  it("serves the last state read well, with its date, when a read fails, and logs every failure", async () => {
    const pannes: [string | number | Error, string][] = [
      [429, "HTTP 429"],
      [503, "HTTP 503"],
      [new TypeError("fetch failed"), "TypeError"],
      ["<!doctype html><title>Erreur</title>", "fichier illisible"],
      [JSON.stringify({ statut: "preparation", date: "hier", sommes: {} }), "fichier illisible"],
    ];
    for (const [panne, raison] of pannes) {
      const g = github();
      publier(g, "2026-11-21");
      const { l, journal, horloge } = lecteur(g);
      await l.etat();
      g.fichiers.set("etat.json", panne);
      horloge.t += DUREE_ETAT_MS;
      expect(await l.etat()).toMatchObject({ statut: "ok", date: "2026-11-21" });
      expect(journal).toEqual([`donnees : lecture en échec (etat.json : ${raison})`]);
      // Asked again a minute later at most, then the new state is served.
      publier(g, "2026-11-22");
      horloge.t += ATTENTE_MS - 1000;
      expect(await l.etat()).toMatchObject({ date: "2026-11-21" });
      expect(g.combien("etat.json")).toBe(2);
      horloge.t += 1000;
      expect(await l.etat()).toMatchObject({ statut: "ok", date: "2026-11-22" });
    }
  });

  it("says the data is unavailable when no state was ever read, and does not hammer GitHub", async () => {
    const g = github();
    g.fichiers.set("etat.json", 500);
    const { l, horloge } = lecteur(g);
    expect(await l.etat()).toEqual({ statut: "indisponible" });
    expect(await l.fichier("noms/ab/cd.json")).toEqual({ statut: "indisponible" });
    horloge.t += ATTENTE_MS - 1000;
    await l.etat();
    expect(g.lus).toEqual(["etat.json"]);
  });

  it("while the pages are prepared, tries a failed read again, then stops the build", async () => {
    const g = github();
    g.fichiers.set("etat.json", 500);
    const { l } = lecteur(g, { exiger: true });
    vi.useFakeTimers();
    try {
      const fin = expect(l.etat()).rejects.toThrow("données indisponibles à la construction : etat.json");
      await vi.runAllTimersAsync();
      await fin;
    } finally {
      vi.useRealTimers();
    }
    expect(g.lus).toEqual(["etat.json", "etat.json", "etat.json", "etat.json", "etat.json"]);
  });

  it("while the pages are prepared, a read that fails twice then answers does not stop the build", async () => {
    const g = github();
    publier(g, "2026-11-22");
    const reponses = g.fetch;
    let manquees = 2;
    g.fetch = async (adresse, init) => {
      if (manquees > 0) {
        manquees -= 1;
        throw new DOMException("timeout", "TimeoutError");
      }
      return reponses(adresse, init);
    };
    const { l } = lecteur(g, { exiger: true });
    vi.useFakeTimers();
    try {
      const lu = l.etat();
      await vi.runAllTimersAsync();
      expect(await lu).toMatchObject({ statut: "ok" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("while the pages are prepared, never takes the day before's file for one of the day that cannot be read", async () => {
    // The two days are in the shared cache (memory, here); the day's fragment is then broken at GitHub.
    const g = github();
    publier(g, "2026-11-21");
    const horloge = { t: DEBUT };
    const visite = lecteur(g, { horloge });
    const prepare = lecteur(g, { horloge, exiger: true });
    for (const { l } of [visite, prepare])
      expect(await l.fichier("noms/ab/cd.json")).toMatchObject({ statut: "ok", date: "2026-11-21" });
    publier(g, "2026-11-22", { nom: "www.d1.example" }, { jours: 2 });
    g.fichiers.set("noms/ab/cd.json", "abîmé");
    horloge.t += DUREE_ETAT_MS;
    expect(await visite.l.fichier("noms/ab/cd.json")).toMatchObject({ statut: "ok", date: "2026-11-21" });
    vi.useFakeTimers();
    try {
      const fin = expect(prepare.l.fichier("noms/ab/cd.json")).rejects.toThrow(
        "données indisponibles à la construction : noms/ab/cd.json",
      );
      await vi.runAllTimersAsync();
      await fin;
    } finally {
      vi.useRealTimers();
    }
  });

  it("while the pages are prepared, stops at once on a rate limit, and marks each read as its own", async () => {
    const g = github();
    g.fichiers.set("etat.json", 429);
    const marques: string[] = [];
    const lire = g.fetch;
    g.fetch = async (adresse, init) => {
      marques.push(new Headers(init?.headers).get("X-Sovermap-Lecture") ?? "");
      return lire(adresse, init);
    };
    const { l } = lecteur(g, { exiger: true });
    await expect(l.etat()).rejects.toThrow("données indisponibles à la construction : etat.json");
    expect(g.lus).toEqual(["etat.json"]);
    g.fichiers.set("etat.json", 500);
    vi.useFakeTimers();
    try {
      const fin = expect(lecteur(g, { exiger: true }).l.etat()).rejects.toThrow();
      await vi.runAllTimersAsync();
      await fin;
    } finally {
      vi.useRealTimers();
    }
    expect(new Set(marques).size).toBe(marques.length);
    expect(marques.every((m) => m !== "")).toBe(true);
  });

  it("reads a fragment through its folder's checksums, once per checksum", async () => {
    const g = github();
    publier(g, "2026-11-22");
    const { l, journal } = lecteur(g);
    expect(await l.fichier("noms/ab/cd.json")).toEqual({
      statut: "ok",
      donnees: [{ nom: "www.d0.example" }],
      date: "2026-11-22",
    });
    expect(g.lus).toEqual(["etat.json", "noms/ab/sommes.json", "noms/ab/cd.json"]);
    await l.fichier("noms/ab/cd.json");
    expect(g.lus).toHaveLength(3);
    expect(await l.fichier("agregats/chiffres.json")).toMatchObject({ statut: "ok", donnees: { domaines: 1 } });
    // Not published, not a data path, or a name every object has: nothing is read, nothing is logged.
    for (const chemin of ["noms/ab/ef.json", "agregats/absent.json", "../etat.json", "constructor", "toString.json"]) {
      expect(await l.fichier(chemin)).toEqual({ statut: "absent" });
    }
    expect(g.lus).toEqual(["etat.json", "noms/ab/sommes.json", "noms/ab/cd.json", "agregats/chiffres.json"]);
    expect(journal).toEqual([]);
  });

  it("shares a read under way between the requests that need it", async () => {
    const g = github();
    publier(g, "2026-11-22");
    const { l } = lecteur(g);
    const reponses = await Promise.all(Array.from({ length: 10 }, () => l.fichier("noms/ab/cd.json")));
    expect(reponses.every((r) => r.statut === "ok")).toBe(true);
    expect(g.lus).toEqual(["etat.json", "noms/ab/sommes.json", "noms/ab/cd.json"]);
  });

  it("leaves GitHub alone for a minute after a failed read: all of it after a 429, that file after a bad file", async () => {
    const g = github();
    publier(g, "2026-11-22");
    g.fichiers.set("noms/ab/cd.json", 429);
    const { l, journal, horloge } = lecteur(g);
    for (let i = 0; i < 5; i += 1) expect(await l.fichier("noms/ab/cd.json")).toEqual({ statut: "indisponible" });
    expect(g.combien("noms/ab/cd.json")).toBe(1);
    expect(journal).toEqual(["donnees : lecture en échec (noms/ab/cd.json : HTTP 429)"]);
    expect(await l.fichier("agregats/chiffres.json")).toEqual({ statut: "indisponible" });
    expect(g.combien("agregats/chiffres.json")).toBe(0);
    // A minute later: a file that does not match pauses that file only.
    horloge.t += ATTENTE_MS;
    g.fichiers.set("noms/ab/cd.json", "[]");
    expect(await l.fichier("noms/ab/cd.json")).toEqual({ statut: "indisponible" });
    expect(await l.fichier("agregats/chiffres.json")).toMatchObject({ statut: "ok" });
    await l.fichier("noms/ab/cd.json");
    expect(g.combien("noms/ab/cd.json")).toBe(2);
    expect(journal).toHaveLength(2);
  });

  it("never keeps a file that does not match its checksum (a stale copy right after a publication)", async () => {
    const horloge = { t: DEBUT };
    const cache = partage(horloge);
    const g = github();
    const { fragment } = publier(g, "2026-11-22");
    g.fichiers.set("noms/ab/cd.json", "[]");
    const { l, journal } = lecteur(g, { memoriser: cache.memoriser, horloge });
    expect(await l.fichier("noms/ab/cd.json")).toEqual({ statut: "indisponible" });
    expect(journal).toEqual(["donnees : lecture en échec (noms/ab/cd.json : somme différente)"]);
    expect([...cache.entrees.keys()].some((k) => k.includes("cd.json"))).toBe(false);
    // Read again a minute later, and served once it matches.
    g.fichiers.set("noms/ab/cd.json", fragment);
    horloge.t += ATTENTE_MS;
    expect(await l.fichier("noms/ab/cd.json")).toMatchObject({ statut: "ok", date: "2026-11-22" });
  });

  it("reads a file published apart (the replayed history) by its own checksum, never one that does not match it", async () => {
    const g = github();
    publier(g, "2026-11-22");
    const corps = { methode: "0.5", jours: [{ date: "2026-11-20" }] };
    const chemin = "rejeu/historique-rejoue.json";
    const { l, journal } = lecteur(g);
    // Not published yet: the page goes on without it.
    expect(await l.fichierAPart(chemin)).toEqual({ statut: "indisponible" });
    // Published with its sum (SHA-256 of the rest of the file, in canonical form: keys sorted).
    g.fichiers.set(chemin, JSON.stringify({ ...corps, somme: sha(jsonStable(corps)) }));
    const apres = lecteur(g);
    expect(await apres.l.fichierAPart(chemin)).toMatchObject({ statut: "ok", donnees: corps });
    // A wrong sum, a missing one, a body that is no JSON object: never served.
    g.fichiers.set(chemin, JSON.stringify({ ...corps, jours: [], somme: sha(jsonStable(corps)) }));
    expect(await lecteur(g).l.fichierAPart(chemin)).toEqual({ statut: "indisponible" });
    g.fichiers.set(chemin, JSON.stringify(corps));
    expect(await lecteur(g).l.fichierAPart(chemin)).toEqual({ statut: "indisponible" });
    g.fichiers.set(chemin, "[1]");
    expect(await lecteur(g).l.fichierAPart(chemin)).toEqual({ statut: "indisponible" });
    expect(journal.length + apres.journal.length).toBeGreaterThanOrEqual(1);
    // Only the files named in the reader: any other path is absent, and nothing is read for it.
    const avant = g.lus.length;
    expect(await l.fichierAPart("agregats/chiffres.json")).toEqual({ statut: "absent" });
    expect(g.lus.length).toBe(avant);
    // Behind the closed door, nothing.
    expect(await lecteur(g, { env: {} }).l.fichierAPart(chemin)).toEqual({ statut: "porte fermée" });
  });

  it("reads a changed file again; an unchanged one is not read, and takes the new day", async () => {
    const g = github();
    publier(g, "2026-11-21", { nom: "a" });
    const { l, horloge } = lecteur(g);
    await l.fichier("noms/ab/cd.json");
    // The next day, the same content: only etat.json is read.
    publier(g, "2026-11-22", { nom: "a" });
    horloge.t += DUREE_ETAT_MS;
    expect(await l.fichier("noms/ab/cd.json")).toEqual({ statut: "ok", donnees: [{ nom: "a" }], date: "2026-11-22" });
    expect(g.lus).toEqual(["etat.json", "noms/ab/sommes.json", "noms/ab/cd.json", "etat.json"]);
    // A new content that cannot be read: yesterday's version, with yesterday's day.
    publier(g, "2026-11-23", { nom: "b" });
    g.fichiers.set("noms/ab/cd.json", 503);
    horloge.t += DUREE_ETAT_MS;
    expect(await l.fichier("noms/ab/cd.json")).toEqual({ statut: "ok", donnees: [{ nom: "a" }], date: "2026-11-22" });
    // Once it can be read (a minute later): the new content, with its day.
    publier(g, "2026-11-23", { nom: "b" });
    horloge.t += ATTENTE_MS;
    expect(await l.fichier("noms/ab/cd.json")).toEqual({ statut: "ok", donnees: [{ nom: "b" }], date: "2026-11-23" });
  });

  it("serves a new function instance from the shared cache, and keeps it when GitHub fails", async () => {
    const horloge = { t: DEBUT };
    const cache = partage(horloge);
    const g = github();
    publier(g, "2026-11-22");
    await lecteur(g, { memoriser: cache.memoriser, horloge }).l.fichier("noms/ab/cd.json");
    expect(g.lus).toHaveLength(3);
    // GitHub fails; a new instance (a cold start) still serves the state, without reading GitHub.
    for (const chemin of ["etat.json", "noms/ab/sommes.json", "noms/ab/cd.json"]) g.fichiers.set(chemin, 429);
    const froid = lecteur(g, { memoriser: cache.memoriser, horloge });
    expect(await froid.l.fichier("noms/ab/cd.json")).toMatchObject({ statut: "ok", date: "2026-11-22" });
    expect(g.lus).toHaveLength(3);
    // An hour later: the shared copy is served while GitHub is asked again (once, failing, logged), then not for a minute.
    horloge.t += DUREE_ETAT_MS;
    expect(await froid.l.etat()).toMatchObject({ statut: "ok", date: "2026-11-22" });
    expect(g.combien("etat.json")).toBe(2);
    expect(froid.journal).toEqual(["donnees : lecture en échec (etat.json : HTTP 429)"]);
    horloge.t += ATTENTE_MS - 1000;
    await froid.l.etat();
    expect(g.combien("etat.json")).toBe(2);
  });

  it("serves yesterday's version of a file that cannot be read today, even from a function that has just started", async () => {
    const horloge = { t: DEBUT };
    const cache = partage(horloge);
    const g = github();
    publier(g, "2026-11-22", { nom: "a" });
    const chaud = lecteur(g, { memoriser: cache.memoriser, horloge });
    await chaud.l.fichier("noms/ab/cd.json");
    // The 23rd is published (the second day in a row); GitHub gives etat.json but refuses the files.
    publier(g, "2026-11-23", { nom: "b" }, { jours: 2 });
    g.fichiers.set("noms/ab/sommes.json", 429);
    g.fichiers.set("noms/ab/cd.json", 429);
    horloge.t += DUREE_ETAT_MS;
    expect(await chaud.l.fichier("noms/ab/cd.json")).toEqual({
      statut: "ok",
      donnees: [{ nom: "a" }],
      date: "2026-11-22",
    });
    // A function that has just started, and never saw the 22nd: it gets the 23rd from the shared cache, and the 22nd
    // from the shared cache too, under its date (the state of each day is kept there by the first function to see it).
    const froid = lecteur(g, { memoriser: cache.memoriser, horloge });
    expect(await froid.l.etat()).toMatchObject({ statut: "ok", date: "2026-11-23" });
    expect(await froid.l.fichier("noms/ab/cd.json")).toEqual({
      statut: "ok",
      donnees: [{ nom: "a" }],
      date: "2026-11-22",
    });
  });

  it("keeps in memory the state of the day before, once read from the shared cache", async () => {
    const horloge = { t: DEBUT };
    const cache = partage(horloge);
    let lectures = 0;
    const compte: Memoriser = (f, cle, options) => {
      const partagee = cache.memoriser(f, cle, options);
      return async (...args) => {
        if (cle[1] === "etat-du-jour") lectures += 1;
        return partagee(...args);
      };
    };
    const g = github();
    publier(g, "2026-11-22", { nom: "a" });
    const chaud = lecteur(g, { memoriser: compte, horloge });
    await chaud.l.fichier("noms/ab/cd.json");
    // The 23rd is published; GitHub refuses the files; a first function reads the 23rd into the shared cache.
    publier(g, "2026-11-23", { nom: "b" }, { jours: 2 });
    g.fichiers.set("noms/ab/sommes.json", 429);
    g.fichiers.set("noms/ab/cd.json", 429);
    horloge.t += DUREE_ETAT_MS;
    await chaud.l.etat();
    horloge.t += 1000;
    // A new function serves the 23rd and falls back on the 22nd five times: it asks the shared cache for the 23rd
    // (to keep it there) and for the 22nd once, never again.
    const froid = lecteur(g, { memoriser: compte, horloge });
    lectures = 0;
    for (let i = 0; i < 5; i += 1) {
      expect(await froid.l.fichier("noms/ab/cd.json")).toEqual({
        statut: "ok",
        donnees: [{ nom: "a" }],
        date: "2026-11-22",
      });
    }
    expect(lectures).toBe(2);
  });

  it("never serves from yesterday a file that is no longer published today", async () => {
    const g = github();
    publier(g, "2026-11-22", { nom: "a" });
    const { l, journal, horloge } = lecteur(g);
    await l.fichier("noms/ab/cd.json");
    // On the 23rd, the name leaves the list: its folder no longer lists the fragment.
    publier(g, "2026-11-23", { nom: "a" }, { jours: 2, sansFragment: true });
    horloge.t += DUREE_ETAT_MS;
    expect(await l.fichier("noms/ab/cd.json")).toEqual({ statut: "absent" });
    expect(g.lus).toEqual(["etat.json", "noms/ab/sommes.json", "noms/ab/cd.json", "etat.json", "noms/ab/sommes.json"]);
    expect(journal).toEqual([]);
  });

  it("falls back on yesterday from the caches only, never from GitHub", async () => {
    const g = github();
    publier(g, "2026-11-22", { nom: "a" });
    const { l, journal, horloge } = lecteur(g);
    await l.etat();
    // The 23rd: the folder is read, the fragment is still yesterday's (a stale copy, which pauses that file only);
    // yesterday's files were never read by anyone, and GitHub only has today's: the folder is not asked again.
    publier(g, "2026-11-23", { nom: "b" }, { jours: 2 });
    g.fichiers.set("noms/ab/cd.json", JSON.stringify([{ nom: "a" }]));
    horloge.t += DUREE_ETAT_MS;
    expect(await l.fichier("noms/ab/cd.json")).toEqual({ statut: "indisponible" });
    expect(g.lus).toEqual(["etat.json", "etat.json", "noms/ab/sommes.json", "noms/ab/cd.json"]);
    expect(journal).toEqual(["donnees : lecture en échec (noms/ab/cd.json : somme différente)"]);
  });

  it("never goes back to an older day served by a stale copy of GitHub's files", async () => {
    const horloge = { t: DEBUT };
    const cache = partage(horloge);
    const g = github();
    publier(g, "2026-11-23");
    const { l } = lecteur(g, { memoriser: cache.memoriser, horloge });
    await l.etat();
    // An edge of raw.githubusercontent.com serves the 22nd again, and the shared cache takes it.
    publier(g, "2026-11-22");
    horloge.t += DUREE_ETAT_MS;
    await l.etat();
    horloge.t += ATTENTE_MS;
    expect(await l.etat()).toMatchObject({ statut: "ok", date: "2026-11-23" });
  });

  it("keeps a bounded number of files in memory", async () => {
    const g = github();
    publier(g, "2026-11-22");
    const { l } = lecteur(g, { fichiers: 2 });
    await l.fichier("noms/ab/cd.json");
    await l.fichier("agregats/chiffres.json");
    // Three files for two places: the least recently used leaves first (the folder's checksums, then the fragment
    // when they come back), and is read again when it is asked for.
    await l.fichier("noms/ab/cd.json");
    expect(g.combien("noms/ab/sommes.json")).toBe(2);
    expect(g.combien("noms/ab/cd.json")).toBe(2);
    expect(g.combien("agregats/chiffres.json")).toBe(1);
  });

  it("checks etat.json at the border", () => {
    const somme = "a".repeat(64);
    expect(lireEtatPublie(null)).toBeNull();
    expect(lireEtatPublie([])).toBeNull();
    expect(lireEtatPublie({ statut: "ok", date: "22/11/2026", sommes: {} })).toBeNull();
    expect(lireEtatPublie({ statut: "ok", date: "2026-13-45", sommes: {} })).toBeNull();
    expect(lireEtatPublie({ statut: "ok", date: "2026-02-30", sommes: {} })).toBeNull();
    expect(lireEtatPublie({ statut: "ok", date: "2026-11-22", jours: 0, sommes: {} })?.jours).toBe(1);
    expect(lireEtatPublie({ statut: "ok", date: "2026-11-22", jours: 3, sommes: {} })?.jours).toBe(3);
    expect(lireEtatPublie({ statut: 1, date: "2026-11-22", sommes: {} })).toBeNull();
    expect(lireEtatPublie({ statut: "ok", date: "2026-11-22", sommes: [] })).toBeNull();
    const etat = lireEtatPublie({
      statut: "ok",
      date: "2026-11-22",
      sommes: { "noms/ab/sommes.json": somme, "../x.json": somme, "noms/cd/sommes.json": "nope", "a.json": 1 },
    });
    expect(etat?.sommes).toEqual({ "noms/ab/sommes.json": somme });
    // No prototype behind the checksums: « constructor » or « toString » is never taken for a published path.
    expect("constructor" in (etat?.sommes ?? {})).toBe(false);
  });
});
