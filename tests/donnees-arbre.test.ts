// The published tree downloaded once for a build (scripts/donnees/arbre.ts, telecharger.ts) and read by the pages prepared
// at build (lib/donnees/lecture.ts): a made-up archive built here, never the network. What is written and where, what is
// refused (a path that leaves the folder, a file that does not match its checksum, an archive that holds no state), that a
// failure of any kind removes the folder and lets the reader go back to GitHub, and that the closed door downloads nothing.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import paquet from "@/package.json";
import { dossierDeConstruction, fetchLocal, NOM_DOSSIER_CONSTRUCTION } from "@/lib/donnees/lecture";
import { agentUtilisateur } from "@/pipeline/sources";
import {
  cheminDeDonnees,
  extraireArchive,
  lireTar,
  MARQUE,
  MOTIF_CHEMIN_DONNEES,
  TAILLE_MAX_FICHIER,
  verifierArbre,
} from "../scripts/donnees/arbre";
import * as telecharger from "../scripts/donnees/telecharger";

const COMMIT = "a".repeat(40);
const AUTRE_COMMIT = "b".repeat(40);

const sha = (texte: string | Buffer) => createHash("sha256").update(texte).digest("hex");

// --- A tar archive, the way the git host writes one: a global header with the commit, then each file under one folder. ---

function entete(nom: string, taille: number, genre: string): Buffer {
  const bloc = Buffer.alloc(512);
  bloc.write(nom, 0, 100, "utf8");
  bloc.write("0000644\0", 100);
  bloc.write("0000000\0", 108);
  bloc.write("0000000\0", 116);
  bloc.write(`${taille.toString(8).padStart(11, "0")}\0`, 124);
  bloc.write("00000000000\0", 136);
  bloc.write("        ", 148);
  bloc.write(genre, 156);
  bloc.write("ustar\0", 257);
  bloc.write("00", 263);
  let somme = 0;
  for (const octet of bloc) somme += octet;
  bloc.write(`${somme.toString(8).padStart(6, "0")}\0 `, 148);
  return bloc;
}

function bloc(genre: string, nom: string, contenu: Buffer): Buffer[] {
  const reste = (512 - (contenu.length % 512)) % 512;
  return [entete(nom, contenu.length, genre), contenu, Buffer.alloc(reste)];
}

function pax(records: Record<string, string>): Buffer {
  const lignes = Object.entries(records).map(([cle, valeur]) => {
    const corps = ` ${cle}=${valeur}\n`;
    let longueur = Buffer.byteLength(corps) + 1;
    if (String(longueur).length > 1) longueur = Buffer.byteLength(corps) + String(longueur).length;
    return `${longueur}${corps}`;
  });
  return Buffer.from(lignes.join(""));
}

type Fichier = { nom: string; contenu: string | Buffer };

function archive(fichiers: Fichier[], options: { commit?: string; racine?: string } = {}): Buffer {
  const racine = options.racine ?? "sovermap-donnees";
  const parties: Buffer[] = [];
  if (options.commit !== undefined) parties.push(...bloc("g", "pax_global_header", pax({ comment: options.commit })));
  for (const { nom, contenu } of fichiers) {
    const octets = typeof contenu === "string" ? Buffer.from(contenu) : contenu;
    const complet = `${racine}/${nom}`;
    if (Buffer.byteLength(complet) > 100) {
      parties.push(...bloc("x", "PaxHeader", pax({ path: complet })));
      parties.push(...bloc("0", complet.slice(0, 99), octets));
    } else {
      parties.push(...bloc("0", complet, octets));
    }
  }
  parties.push(Buffer.alloc(1024));
  return gzipSync(Buffer.concat(parties));
}

/** A small published tree: two index files, a folder of names with its fragment and the state that lists them all. */
function arbre(): Fichier[] {
  const fragment = JSON.stringify({ "www.exemple.example": { nom: "www.exemple.example" } });
  const sommesNoms = JSON.stringify({ "ab12.json": sha(fragment) });
  const index = JSON.stringify({ domaines: [] });
  const etat = JSON.stringify({
    date: "2026-12-19",
    sommes: { "noms/ab/sommes.json": sha(sommesNoms), "index/domaines.json": sha(index) },
  });
  return [
    { nom: "etat.json", contenu: etat },
    { nom: "index/domaines.json", contenu: index },
    { nom: "noms/ab/sommes.json", contenu: sommesNoms },
    { nom: "noms/ab/ab12.json", contenu: fragment },
    { nom: "README.md", contenu: "not data" },
  ];
}

const racine = mkdtempSync(path.join(tmpdir(), "sovermap-arbre-"));
afterAll(() => rmSync(racine, { recursive: true, force: true }));
let dossier = "";
let n = 0;
beforeEach(() => {
  n += 1;
  dossier = path.join(racine, `arbre-${n}`);
});

describe("the names of the files an archive brings", () => {
  it("keeps a lower-case data path under the archive's own folder, and nothing else", () => {
    expect(cheminDeDonnees("sovermap-donnees/index/domaines.json")).toBe("index/domaines.json");
    expect(cheminDeDonnees("x/etat.json")).toBe("etat.json");
    for (const nom of [
      "x/README.md",
      "x/index/Domaines.json",
      "x/index/a b.json",
      "x/index/../etat.json",
      "x/./etat.json",
      "x//etat.json",
      "x/index/domaines.json.exe",
      "etat.json",
      "x/.github/workflows/x.json",
    ]) {
      expect(cheminDeDonnees(nom), nom).toBeNull();
    }
  });
});

describe("the pattern of a data path", () => {
  it("accepts the published paths and no folder named « . » or « .. »", () => {
    for (const chemin of ["etat.json", "domaines/57/d6.json", "index/domaines.v2.json", "noms/fc/sommes.json"]) {
      expect(MOTIF_CHEMIN_DONNEES.test(chemin), chemin).toBe(true);
    }
    for (const chemin of [
      "index/../etat.json",
      "a/../../x.json",
      "a/b/../../../x.json",
      "a/./b.json",
      "a/..",
      "../x.json",
      "index/Domaines.json",
    ]) {
      expect(MOTIF_CHEMIN_DONNEES.test(chemin), chemin).toBe(false);
    }
  });
});

describe("the archive of the tree", () => {
  it("writes the data files, the commit it names and its marker, and skips what is not data", () => {
    const marque = extraireArchive(archive(arbre(), { commit: COMMIT }), dossier, "donnees");
    expect(marque).toEqual({ version: 1, ref: "donnees", commit: COMMIT, date: "2026-12-19", fichiers: 4 });
    expect(JSON.parse(readFileSync(path.join(dossier, MARQUE), "utf8"))).toEqual(marque);
    expect(readFileSync(path.join(dossier, "index", "domaines.json"), "utf8")).toBe('{"domaines":[]}');
    expect(existsSync(path.join(dossier, "README.md"))).toBe(false);
  });

  it("reads a long name (pax header) and the commit when the host names none", () => {
    const longue = `noms/ab/${"a".repeat(90)}.json`;
    const contenu = "{}";
    const sommesNoms = JSON.stringify({ [`${"a".repeat(90)}.json`]: sha(contenu) });
    const etat = JSON.stringify({ date: "2026-12-19", sommes: { "noms/ab/sommes.json": sha(sommesNoms) } });
    const marque = extraireArchive(
      archive([
        { nom: "etat.json", contenu: etat },
        { nom: "noms/ab/sommes.json", contenu: sommesNoms },
        { nom: longue, contenu },
      ]),
      dossier,
      COMMIT,
    );
    expect(marque.commit).toBeNull();
    expect(marque.ref).toBe(COMMIT);
    expect(readFileSync(path.join(dossier, longue), "utf8")).toBe(contenu);
    expect(lireTar(Buffer.alloc(0)).entrees).toEqual([]);
  });

  it("empties the folder first: nothing of an earlier tree stays", () => {
    mkdirSync(dossier, { recursive: true });
    writeFileSync(path.join(dossier, "ancien.json"), "{}");
    extraireArchive(archive(arbre()), dossier, "donnees");
    expect(existsSync(path.join(dossier, "ancien.json"))).toBe(false);
  });

  it("never writes a path that leaves its folder, nor a file the reader would refuse", () => {
    const fichiers = [
      ...arbre(),
      { nom: "../dehors.json", contenu: "{}" },
      { nom: "index/../../dehors2.json", contenu: "{}" },
      { nom: "index/trop-gros.json", contenu: Buffer.alloc(TAILLE_MAX_FICHIER + 1, 0x20) },
    ];
    extraireArchive(archive(fichiers), dossier, "donnees");
    expect(existsSync(path.join(racine, "dehors.json"))).toBe(false);
    expect(existsSync(path.join(racine, "dehors2.json"))).toBe(false);
    expect(existsSync(path.join(dossier, "dehors.json"))).toBe(false);
    expect(existsSync(path.join(dossier, "index", "trop-gros.json"))).toBe(false);
  });

  it("refuses a file that does not match its checksum, and leaves no marker", () => {
    const fichiers = arbre().map((f) => (f.nom === "index/domaines.json" ? { ...f, contenu: '{"domaines":[1]}' } : f));
    expect(() => extraireArchive(archive(fichiers), dossier, "donnees")).toThrow(
      /somme différente : index\/domaines\.json/,
    );
    expect(existsSync(path.join(dossier, MARQUE))).toBe(false);
  });

  it("refuses a fragment that does not match the checksum its folder lists", () => {
    const fichiers = arbre().map((f) => (f.nom === "noms/ab/ab12.json" ? { ...f, contenu: "{}" } : f));
    expect(() => extraireArchive(archive(fichiers), dossier, "donnees")).toThrow(
      /somme différente : noms\/ab\/ab12\.json/,
    );
  });

  it("refuses a file the state lists and the archive lacks", () => {
    const fichiers = arbre().filter((f) => f.nom !== "noms/ab/ab12.json");
    expect(() => extraireArchive(archive(fichiers), dossier, "donnees")).toThrow(
      /absent de l'archive : noms\/ab\/ab12\.json/,
    );
    expect(() =>
      extraireArchive(archive(arbre().filter((f) => f.nom !== "index/domaines.json")), dossier, "donnees"),
    ).toThrow(/absent de l'archive/);
  });

  it("refuses an archive with no state, a state with no date or no checksums, a checksum that is not one, and bytes that are no archive", () => {
    expect(() => extraireArchive(archive([{ nom: "index/domaines.json", contenu: "{}" }]), dossier, "donnees")).toThrow(
      /sans état publié/,
    );
    expect(() =>
      extraireArchive(archive([{ nom: "etat.json", contenu: '{"sommes":{}}' }]), dossier, "donnees"),
    ).toThrow(/sans date/);
    expect(() =>
      extraireArchive(archive([{ nom: "etat.json", contenu: '{"date":"2026-12-19"}' }]), dossier, "donnees"),
    ).toThrow(/sans sommes/);
    const mauvaise = JSON.stringify({ date: "2026-12-19", sommes: { "index/domaines.json": "pas-une-somme" } });
    expect(() => extraireArchive(archive([{ nom: "etat.json", contenu: mauvaise }]), dossier, "donnees")).toThrow(
      /somme n'est pas valide/,
    );
    expect(() => extraireArchive(Buffer.from("pas une archive"), dossier, "donnees")).toThrow(/archive illisible/);
    expect(() => verifierArbre(path.join(racine, "inexistant"))).toThrow();
  });
});

describe("the download of the tree for a build (scripts/donnees/telecharger.ts)", () => {
  const ROBOTS_LIBRE = () => new Response("not found", { status: 404 });
  let demandes: { adresse: string; agent: string | null }[] = [];
  let attentes: number[] = [];
  let env: Record<string, string> = {};

  beforeEach(() => {
    demandes = [];
    attentes = [];
    env = {
      VERCEL: "1",
      SITE_PUBLIC: "open",
      SOVERMAP_DONNEES_CONSTRUCTION: dossier,
      SOVERMAP_DONNEES_REVISION: COMMIT,
    };
  });
  afterEach(() => rmSync(dossier, { recursive: true, force: true }));

  /** A fetch that answers each address from `reponses`, in the order asked, and notes what was asked. */
  function faux(reponses: Record<string, () => Response>): typeof fetch {
    return (async (entree: string | URL | Request, init?: RequestInit) => {
      const adresse = String(entree);
      const agent = new Headers(init?.headers).get("User-Agent");
      demandes.push({ adresse, agent });
      const reponse = reponses[adresse];
      if (reponse === undefined) throw new Error(`adresse inattendue : ${adresse}`);
      return reponse();
    }) as typeof fetch;
  }
  const attente = async (ms: number) => {
    attentes.push(ms);
  };
  const ARCHIVE = `https://codeload.github.com/sovermap/sovermap/tar.gz/${COMMIT}`;
  const octets = (a: Buffer) => new Response(new Uint8Array(a), { status: 200 });

  it("downloads the archive of the commit the build was started for, in one request, after the robots.txt and a second", async () => {
    const f = faux({
      "https://codeload.github.com/robots.txt": ROBOTS_LIBRE,
      [ARCHIVE]: () => octets(archive(arbre(), { commit: COMMIT })),
    });
    const r = await telecharger.telechargerArbre(env, f, attente);
    expect(r.etat).toBe("fait");
    expect(r.ligne).toContain("4 fichiers");
    expect(demandes.map((d) => d.adresse)).toEqual(["https://codeload.github.com/robots.txt", ARCHIVE]);
    expect(attentes).toEqual([1000]);
    // The project's own agent, the one of the site's reads.
    for (const d of demandes) expect(d.agent).toBe(agentUtilisateur(paquet.version, { PORTE: "ouverte" }));
    expect(JSON.parse(readFileSync(path.join(dossier, MARQUE), "utf8"))).toMatchObject({ ref: COMMIT, commit: COMMIT });
  });

  it("asks for the branch when the workflow gave no commit", async () => {
    delete env["SOVERMAP_DONNEES_REVISION"];
    const f = faux({
      "https://codeload.github.com/robots.txt": ROBOTS_LIBRE,
      "https://codeload.github.com/sovermap/sovermap/tar.gz/refs/heads/donnees": () => octets(archive(arbre())),
    });
    expect((await telecharger.telechargerArbre(env, f, attente)).etat).toBe("fait");
    expect(JSON.parse(readFileSync(path.join(dossier, MARQUE), "utf8")).ref).toBe("donnees");
  });

  it("follows a redirect to its own host only, five at most", async () => {
    const reponses = {
      "https://codeload.github.com/robots.txt": ROBOTS_LIBRE,
      [ARCHIVE]: () => new Response(null, { status: 302, headers: { location: "/sovermap/sovermap/tar.gz/suite" } }),
      "https://codeload.github.com/sovermap/sovermap/tar.gz/suite": () => octets(archive(arbre(), { commit: COMMIT })),
    };
    expect((await telecharger.telechargerArbre(env, faux(reponses), attente)).etat).toBe("fait");
    const ailleurs = {
      ...reponses,
      [ARCHIVE]: () => new Response(null, { status: 302, headers: { location: "https://ailleurs.example/a.tgz" } }),
    };
    const r = await telecharger.telechargerArbre(env, faux(ailleurs), attente);
    expect(r.etat).toBe("echec");
    expect(r.ligne).toContain("redirection hors de l'hôte");
    expect(existsSync(dossier)).toBe(false);
    const boucle = {
      ...reponses,
      [ARCHIVE]: () => new Response(null, { status: 302, headers: { location: ARCHIVE } }),
    };
    expect((await telecharger.telechargerArbre(env, faux(boucle), attente)).ligne).toContain("trop de redirections");
  });

  it("respects the robots.txt of the host: a refusal, or no answer, is no download (RFC 9309)", async () => {
    const refuse = faux({
      "https://codeload.github.com/robots.txt": () =>
        new Response("User-agent: *\nDisallow: /sovermap/\n", { status: 200 }),
    });
    const r = await telecharger.telechargerArbre(env, refuse, attente);
    expect(r.etat).toBe("echec");
    expect(r.ligne).toContain("robots.txt");
    expect(demandes).toHaveLength(1);
    demandes = [];
    attentes = [];
    const panne = faux({ "https://codeload.github.com/robots.txt": () => new Response("", { status: 503 }) });
    const sansReponse = await telecharger.telechargerArbre(env, panne, attente);
    expect(sansReponse.etat).toBe("echec");
    expect(sansReponse.ligne).toContain("après 3 essais");
    // Tried three times in all, never the archive.
    expect(demandes).toHaveLength(3);
    expect(attentes).toEqual([2000, 4000]);
    // A rule for another robot, or an empty Disallow, forbids nothing.
    demandes = [];
    const autre = faux({
      "https://codeload.github.com/robots.txt": () =>
        new Response("User-agent: autre\nDisallow: /\n\nUser-agent: *\nDisallow:\n", { status: 200 }),
      [ARCHIVE]: () => octets(archive(arbre(), { commit: COMMIT })),
    });
    expect((await telecharger.telechargerArbre(env, autre, attente)).etat).toBe("fait");
  });

  it("falls back, folder removed and said so, on any failure: an error of the host, a wrong commit, a damaged archive", async () => {
    mkdirSync(dossier, { recursive: true });
    writeFileSync(path.join(dossier, MARQUE), "{}");
    for (const [reponse, raison] of [
      [() => new Response("", { status: 500 }), /HTTP 500/],
      [() => octets(archive(arbre(), { commit: AUTRE_COMMIT })), /pas celle du commit demandé/],
      [() => octets(Buffer.from("pas une archive")), /archive illisible/],
      [
        () =>
          octets(
            archive(
              arbre().map((f) =>
                f.nom === "etat.json" ? { ...f, contenu: '{"date":"2026-12-19","sommes":{"a.json":"x"}}' } : f,
              ),
            ),
          ),
        /somme n'est pas valide/,
      ],
    ] as const) {
      const f = faux({ "https://codeload.github.com/robots.txt": ROBOTS_LIBRE, [ARCHIVE]: reponse });
      const r = await telecharger.telechargerArbre(env, f, attente);
      expect(r.etat).toBe("echec");
      expect(r.ligne).toMatch(raison);
      expect(r.ligne).toContain("lisent chaque fichier par son adresse");
      expect(existsSync(dossier)).toBe(false);
    }
    // A network error is no more a reason to fail the build.
    const panne = (async () => {
      throw new Error("réseau coupé");
    }) as unknown as typeof fetch;
    expect((await telecharger.telechargerArbre(env, panne, attente)).ligne).toContain("réseau coupé");
  });

  it("tries three times, a few seconds apart, and takes the first that works", async () => {
    let appels = 0;
    const f = faux({
      "https://codeload.github.com/robots.txt": ROBOTS_LIBRE,
      [ARCHIVE]: () => {
        appels += 1;
        return appels < 3 ? new Response("", { status: 502 }) : octets(archive(arbre(), { commit: COMMIT }));
      },
    });
    const r = await telecharger.telechargerArbre(env, f, attente);
    expect(r.etat).toBe("fait");
    expect(appels).toBe(3);
    // A second before each archive, then 2 s and 4 s between the tries: never two requests less than a second apart.
    expect(attentes).toEqual([1000, 2000, 1000, 4000, 1000]);
    expect(demandes.map((d) => d.adresse)).toEqual([
      "https://codeload.github.com/robots.txt",
      ARCHIVE,
      "https://codeload.github.com/robots.txt",
      ARCHIVE,
      "https://codeload.github.com/robots.txt",
      ARCHIVE,
    ]);
    expect(existsSync(path.join(dossier, MARQUE))).toBe(true);
  });

  it("gives up after three tries, says so, and leaves no folder; a failure no new try can change is not tried again", async () => {
    const f = faux({
      "https://codeload.github.com/robots.txt": ROBOTS_LIBRE,
      [ARCHIVE]: () => new Response("", { status: 500 }),
    });
    const r = await telecharger.telechargerArbre(env, f, attente);
    expect(r.etat).toBe("echec");
    expect(r.ligne).toContain("après 3 essais");
    expect(r.ligne).toContain("HTTP 500");
    expect(demandes.filter((d) => d.adresse === ARCHIVE)).toHaveLength(3);
    expect(existsSync(dossier)).toBe(false);
    // Another commit, a refusal of the robots.txt, a wrong account name: once.
    demandes = [];
    const autre = faux({
      "https://codeload.github.com/robots.txt": ROBOTS_LIBRE,
      [ARCHIVE]: () => octets(archive(arbre(), { commit: AUTRE_COMMIT })),
    });
    expect((await telecharger.telechargerArbre(env, autre, attente)).etat).toBe("echec");
    expect(demandes.filter((d) => d.adresse === ARCHIVE)).toHaveLength(1);
  });

  it("is never a reason to fail the build: the script exits 0 and says why, whatever goes wrong", () => {
    const script = path.join("scripts", "donnees", "telecharger.ts");
    const lancer = (variables: Record<string, string>) =>
      spawnSync(process.execPath, [script], {
        encoding: "utf8",
        env: {
          ...process.env,
          VERCEL: "",
          SITE_PUBLIC: "",
          SOVERMAP_TELECHARGER_ARBRE: "",
          SOVERMAP_DONNEES_LOCALES: "",
          SOVERMAP_GITHUB_OWNER: "",
          SOVERMAP_DONNEES_CONSTRUCTION: dossier,
          ...variables,
        },
      });
    // Outside a build of Vercel: nothing to do.
    const hors = lancer({});
    expect(hors.status).toBe(0);
    expect(hors.stdout).toContain("rien à télécharger");
    // Forced, the door open, an account name that is not one: no request is made, the line says it, the exit code is 0.
    const echec = lancer({ SOVERMAP_TELECHARGER_ARBRE: "1", SITE_PUBLIC: "open", SOVERMAP_GITHUB_OWNER: "../x" });
    expect(echec.status).toBe(0);
    expect(echec.stdout).toContain("non téléchargé");
    expect(existsSync(dossier)).toBe(false);
  });

  it("downloads nothing behind a closed door, outside a build of Vercel, or with a local folder of data", async () => {
    const f = faux({});
    for (const autre of [
      { ...env, SITE_PUBLIC: "closed" },
      { ...env, SITE_PUBLIC: "" },
      { ...env, VERCEL: "" },
      { ...env, SOVERMAP_DONNEES_LOCALES: "C:/donnees" },
    ]) {
      expect((await telecharger.telechargerArbre(autre, f, attente)).etat).toBe("ignore");
    }
    expect(demandes).toEqual([]);
  });

  it("refuses an account name that is not one, and uses the project's own when none is given", async () => {
    expect(
      (await telecharger.telechargerArbre({ ...env, SOVERMAP_GITHUB_OWNER: "../x" }, faux({}), attente)).etat,
    ).toBe("echec");
    expect(demandes).toEqual([]);
  });

  it("agrees with the reader on the folder's name and on what marks it usable", async () => {
    expect(telecharger.NOM_DOSSIER_CONSTRUCTION).toBe(NOM_DOSSIER_CONSTRUCTION);
    expect(telecharger.dossierDeConstruction({})).toBe(path.join(tmpdir(), NOM_DOSSIER_CONSTRUCTION));
    const f = faux({
      "https://codeload.github.com/robots.txt": ROBOTS_LIBRE,
      [ARCHIVE]: () => octets(archive(arbre(), { commit: COMMIT })),
    });
    await telecharger.telechargerArbre(env, f, attente);
    const construction = { NEXT_PHASE: "phase-production-build", SOVERMAP_DONNEES_CONSTRUCTION: dossier };
    // Only while the pages are prepared, only the commit that was asked, never a folder without its marker.
    expect(dossierDeConstruction(construction, COMMIT)).toBe(path.resolve(dossier));
    expect(dossierDeConstruction({ ...construction, NEXT_PHASE: "phase-production-server" }, COMMIT)).toBeUndefined();
    expect(dossierDeConstruction({}, COMMIT)).toBeUndefined();
    expect(dossierDeConstruction(construction, AUTRE_COMMIT)).toBeUndefined();
    expect(dossierDeConstruction(construction, "")).toBeUndefined();
    rmSync(path.join(dossier, MARQUE));
    expect(dossierDeConstruction(construction, COMMIT)).toBeUndefined();
  });
});

describe("the reader of the folder", () => {
  it("reads the file of an address built for a commit as for the branch, and never one outside its folder", async () => {
    extraireArchive(archive(arbre(), { commit: COMMIT }), dossier, COMMIT);
    const lire = fetchLocal(dossier);
    for (const ref of ["donnees", COMMIT]) {
      const r = await lire(`https://raw.githubusercontent.com/sovermap/sovermap/${ref}/index/domaines.json`);
      expect(r.status, ref).toBe(200);
      expect(await r.text()).toBe('{"domaines":[]}');
    }
    for (const adresse of [
      "https://raw.githubusercontent.com/sovermap/sovermap/main/index/domaines.json",
      `https://raw.githubusercontent.com/sovermap/sovermap/${COMMIT.slice(1)}/index/domaines.json`,
      `https://raw.githubusercontent.com/sovermap/sovermap/${COMMIT}/%2e%2e/%2e%2e/etat.json`,
      `https://raw.githubusercontent.com/sovermap/sovermap/${COMMIT}/index/absent.json`,
    ]) {
      expect((await lire(adresse)).status, adresse).toBe(404);
    }
  });
});
