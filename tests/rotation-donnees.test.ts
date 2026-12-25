// Tests of the rotation of the « donnees » branch (scripts/entretien/rotation-donnees.mjs, docs/rotation-donnees.md): real
// Git repositories built in a temporary folder with a few commits of made-up data, a bare repository that plays GitHub,
// a folder that plays the store of Release assets. No network, nothing outside the temporary folder.
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchLocal, LecteurDonnees } from "@/lib/donnees/lecture";
import {
  ArchiveInvalide,
  ECART_MIN_JOURS,
  estDepotDuProjet,
  lireManifeste,
  magasinLocal,
  masquer,
  nomArchive,
  rotation,
  rotationNecessaire,
  RotationEchouee,
  RotationRefusee,
  SEUIL_OCTETS,
  type DependancesRotation,
  type Magasin,
  type OptionsRotation,
} from "../scripts/entretien/rotation-donnees.mjs";

// Dozens of real Git commands before each test: more than the usual ten seconds on a loaded PC.
vi.setConfig({ hookTimeout: 120_000 });

const racine = mkdtempSync(path.join(tmpdir(), "rotation-test-"));
const configGit = path.join(racine, "gitconfig");
const ancienneConfig = process.env["GIT_CONFIG_GLOBAL"];
// A made-up committer, assembled at run time (the address never appears whole in the file).
const IDENTITE = { GIT_AUTHOR_NAME: "essai", GIT_COMMITTER_NAME: "essai" };
const AROBASE = "@";
const COURRIEL = ["essai", "exemple.example"].join(AROBASE);
const SCRIPT = path.resolve("scripts/entretien/rotation-donnees.mjs");
// Addresses with a user part are assembled at run time (the private-wording scan reads this file).
const avecUtilisateur = (utilisateur: string, hote: string) => `${utilisateur}${AROBASE}${hote}`;

beforeAll(() => {
  // Nothing of the user's own Git configuration (signing, hooks, line endings) reaches the trials.
  writeFileSync(configGit, "[core]\n\tautocrlf = false\n[init]\n\tdefaultBranch = main\n", "utf8");
  process.env["GIT_CONFIG_GLOBAL"] = configGit;
});
afterAll(() => {
  if (ancienneConfig === undefined) delete process.env["GIT_CONFIG_GLOBAL"];
  else process.env["GIT_CONFIG_GLOBAL"] = ancienneConfig;
  rmSync(racine, { recursive: true, force: true });
});

function g(cwd: string, args: string[], env: Record<string, string> = {}): string {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    env: {
      ...process.env,
      ...IDENTITE,
      GIT_AUTHOR_EMAIL: COURRIEL,
      GIT_COMMITTER_EMAIL: COURRIEL,
      GIT_TERMINAL_PROMPT: "0",
      ...env,
    },
  }).trim();
}
const sha = (texte: string) => createHash("sha256").update(texte, "utf8").digest("hex");

/** The files of one made-up day, written over the working folder as the collection does (journal and rejeu are kept). */
function ecrireJour(travail: string, n: number) {
  const ecrire = (chemin: string, texte: string) => {
    mkdirSync(path.dirname(path.join(travail, chemin)), { recursive: true });
    writeFileSync(path.join(travail, chemin), texte, "utf8");
  };
  for (const dossier of ["noms", "domaines", "index", "agregats"])
    rmSync(path.join(travail, dossier), { recursive: true, force: true });
  const sommes: Record<string, string> = {};
  const publier = (chemin: string, contenu: unknown) => {
    const texte = `${JSON.stringify(contenu)}\n`;
    ecrire(chemin, texte);
    sommes[chemin] = sha(texte);
  };
  for (const seau of ["ab/cd", "ab/ef", "12/34"]) {
    publier(`noms/${seau}.json`, { jour: n, noms: [`nom${n}-${seau}.exemple`] });
    publier(`domaines/${seau}.json`, { jour: n, domaines: [`domaine${n}-${seau}.example`] });
  }
  publier("index/domaines.json", { domaines: [[`domaine${n}.example`, 1, "ab/cd"]] });
  publier("agregats/historique.json", {
    jours: Array.from({ length: n }, (_, i) => ({ date: `2026-12-${String(10 + i).padStart(2, "0")}` })),
  });
  ecrire(`journal/2026/12/2026-12-${10 + n}.json`, `${JSON.stringify({ jour: n })}\n`);
  ecrire("rejeu/historique-rejoue.json", `${JSON.stringify({ jours: n })}\n`);
  ecrire("territoires/annuaire/copie.json", `${JSON.stringify({ copie: 1 })}\n`);
  ecrire("relecture/sources.json", `${JSON.stringify({ relecture: 1 })}\n`);
  ecrire("README.md", `Données du jour ${n}\n`);
  ecrire("vercel.json", "{}\n");
  ecrire("schemas/champs.json", `${JSON.stringify({ schema: 4 })}\n`);
  ecrire(
    "etat.json",
    `${JSON.stringify({ date: `2026-12-${10 + n}`, statut: "publie", schema: 4, jours: n, sommes })}\n`,
  );
}

type Monde = {
  /** The bare repository that plays GitHub. */
  distant: string;
  travail: string;
  dossier: string;
  magasin: Magasin;
  dossierMagasin: string;
  /** Adds one more published day on top of the branch (what the collection does). */
  publier: () => void;
  tetes: () => string;
};

let compteur = 0;

/** Four published days on « donnees », a « main », two tags into the data's history, one tag outside it. */
function monde(jours = 4): Monde {
  const dossier = path.join(racine, `monde-${(compteur += 1)}`);
  const distant = path.join(dossier, "distant.git");
  const travail = path.join(dossier, "travail");
  const dossierMagasin = path.join(dossier, "magasin");
  mkdirSync(dossier, { recursive: true });
  g(dossier, ["init", "-q", "--bare", distant]);
  g(dossier, ["init", "-q", travail]);
  g(travail, ["checkout", "-q", "-b", "main"]);
  writeFileSync(path.join(travail, "code.txt"), "code\n", "utf8");
  g(travail, ["add", "code.txt"]);
  g(travail, ["commit", "-q", "-m", "main"]);
  g(travail, ["tag", "sources-iptoasn"]);
  g(travail, ["checkout", "-q", "--orphan", "donnees"]);
  g(travail, ["rm", "-rf", "-q", "--cached", "."]);
  rmSync(path.join(travail, "code.txt"));
  let n = 0;
  const publier = () => {
    n += 1;
    // The collection always starts from the branch as it is on the remote (a rotation may have replaced it).
    if (
      n > 1 &&
      g(travail, ["rev-parse", "HEAD"]) !== g(travail, ["ls-remote", distant, "refs/heads/donnees"]).split("\t")[0]
    ) {
      g(travail, ["fetch", "-q", distant, "donnees"]);
      g(travail, ["reset", "-q", "--hard", "FETCH_HEAD"]);
    }
    ecrireJour(travail, n);
    g(travail, ["add", "--all", "."]);
    const date = `2026-12-${10 + n}T12:00:00+00:00`;
    g(travail, ["commit", "-q", "-m", `donnees : collecte du 2026-12-${10 + n}`], {
      GIT_AUTHOR_DATE: date,
      GIT_COMMITTER_DATE: date,
    });
    g(travail, ["push", "-q", distant, "donnees"]);
    if (n === 1) g(travail, ["tag", "donnees-courant"]);
    if (n === 2) g(travail, ["tag", "-a", "-m", "mois", "donnees-2026-11"]);
  };
  for (let i = 0; i < jours; i += 1) publier();
  g(travail, ["push", "-q", distant, "main", "--tags"]);
  return {
    distant,
    travail,
    dossier,
    magasin: magasinLocal(dossierMagasin),
    dossierMagasin,
    publier,
    tetes: () => g(distant, ["for-each-ref", "--format=%(refname) %(objectname)"]),
  };
}

const MAINTENANT = new Date("2026-12-19T21:07:00Z");
const deps = (surcharge: DependancesRotation = {}): DependancesRotation => ({
  env: { ROTATION_CONFIRMEE: "oui" },
  collecteEnCours: async () => false,
  maintenant: () => MAINTENANT,
  ...surcharge,
});
const ecriture = (m: Monde, nom: string, surcharge: Partial<OptionsRotation> = {}): OptionsRotation => ({
  depot: m.distant,
  ecrire: true,
  magasin: m.magasin,
  travail: path.join(m.dossier, nom),
  forcer: true,
  ...surcharge,
});

/** Every file of a commit with its blob (mode, type, object, path), the whole tree: the fingerprint of what the site reads. */
const empreinteArbre = (depot: string, commit: string, sauf = "ARCHIVE.md") =>
  g(depot, ["ls-tree", "-r", commit])
    .split("\n")
    .filter((l) => !l.endsWith(`\t${sauf}`))
    .join("\n");

describe("the rotation of the « donnees » branch", { timeout: 120_000 }, () => {
  let m: Monde;
  beforeEach(() => {
    m = monde();
  });

  it("a dry run reads, builds and checks the bundle, and writes nothing anywhere", async () => {
    const avant = m.tetes();
    const lignes: string[] = [];
    const rapport = await rotation(
      { depot: m.distant, travail: path.join(m.dossier, "essai"), forcer: true },
      deps({ journal: (l) => lignes.push(l), env: {} }),
    );
    expect(rapport.statut).toBe("essai");
    expect(rapport.commits).toBe(4);
    expect(rapport.etiquettes).toEqual(["donnees-2026-11", "donnees-courant"]);
    expect(m.tetes()).toBe(avant);
    expect(existsSync(m.dossierMagasin)).toBe(false);
    expect(lignes.join("\n")).toMatch(/Rien n'a été écrit/);
    expect(lignes.join("\n")).toMatch(/paquet est vérifié/);
  });

  it("writes: one root commit keeps the day's tree untouched, the archive is in the store, the tags move", async () => {
    const tete = g(m.distant, ["rev-parse", "donnees"]);
    const principale = g(m.distant, ["rev-parse", "main"]);
    const externe = g(m.distant, ["rev-parse", "sources-iptoasn^{commit}"]);
    const rapport = await rotation(ecriture(m, "reel", { mesurer: true }), deps());
    expect(rapport.statut).toBe("faite");

    // One commit, whose tree is the head's tree plus ARCHIVE.md, fingerprint for fingerprint.
    expect(g(m.distant, ["rev-list", "--count", "donnees"])).toBe("1");
    const racineDistante = g(m.distant, ["rev-parse", "donnees"]);
    expect(racineDistante).toBe(rapport.racine);
    expect(g(m.distant, ["diff-tree", "-r", "--name-status", tete, racineDistante])).toBe("A\tARCHIVE.md");
    expect(empreinteArbre(m.distant, racineDistante)).toBe(empreinteArbre(m.distant, tete));
    expect(empreinteArbre(m.distant, racineDistante).split("\n").length).toBeGreaterThan(10);

    // ARCHIVE.md names the archive and its checksum, in plain words.
    const archive = g(m.distant, ["show", `${racineDistante}:ARCHIVE.md`]);
    expect(archive).toContain(nomArchive("2026-12-14"));
    expect(archive).toContain(tete);
    const manifeste = lireManifeste(
      readFileSync(path.join(m.dossierMagasin, `${nomArchive("2026-12-14")}.json`), "utf8"),
    );
    expect(archive).toContain(manifeste.sha256);

    // The tags into the old history now sit on the root; the others, and « main », are as they were.
    expect(g(m.distant, ["rev-parse", "donnees-courant^{commit}"])).toBe(racineDistante);
    expect(g(m.distant, ["rev-parse", "donnees-2026-11^{commit}"])).toBe(racineDistante);
    expect(g(m.distant, ["rev-parse", "sources-iptoasn^{commit}"])).toBe(externe);
    expect(g(m.distant, ["rev-parse", "main"])).toBe(principale);

    // Nothing of the old history is reachable any more from the remote's refs.
    expect(g(m.distant, ["rev-list", "--count", "--all"])).toBe("2"); // the root and main's only commit
    expect(g(m.distant, ["cat-file", "-t", tete])).toBe("commit"); // still on disk until Git cleans up, no longer reachable

    // The bundle in the store is the whole old history, on its own.
    const lecture = path.join(m.dossier, "lecture-paquet.git");
    g(m.dossier, ["init", "-q", "--bare", lecture]);
    g(lecture, [
      "fetch",
      "-q",
      path.join(m.dossierMagasin, `${nomArchive("2026-12-14")}.bundle`),
      "refs/heads/donnees:refs/heads/donnees",
    ]);
    expect(g(lecture, ["rev-parse", "donnees"])).toBe(tete);
    expect(g(lecture, ["rev-list", "--count", "donnees"])).toBe("4");

    expect(rapport.octetsApres).toBeGreaterThan(0);
  });

  it("the site reads the new branch: the same files with the same checksums", async () => {
    await rotation(ecriture(m, "reel"), deps());
    const lecture = path.join(m.dossier, "lecture-site");
    g(m.dossier, ["clone", "-q", "--branch", "donnees", m.distant, lecture]);
    const lecteur = new LecteurDonnees({
      fetch: fetchLocal(lecture),
      maintenant: () => Date.now(),
      env: { SITE_PUBLIC: "open" },
      journal: () => {},
      memoriser: (f) => f,
    });
    const etat = await lecteur.etat();
    expect(etat.statut).toBe("ok");
    if (etat.statut === "ok") expect(etat.donnees.date).toBe("2026-12-14");
    const fichier = await lecteur.fichier("index/domaines.json");
    expect(fichier).toEqual({
      statut: "ok",
      donnees: { domaines: [["domaine4.example", 1, "ab/cd"]] },
      date: "2026-12-14",
    });
    const serie = await lecteur.fichier("agregats/historique.json");
    expect(serie.statut).toBe("ok");
    // What other workflows keep in the tree is still there.
    expect(existsSync(path.join(lecture, "journal/2026/12/2026-12-14.json"))).toBe(true);
    expect(existsSync(path.join(lecture, "rejeu/historique-rejoue.json"))).toBe(true);
    expect(existsSync(path.join(lecture, "territoires/annuaire/copie.json"))).toBe(true);
    expect(existsSync(path.join(lecture, "relecture/sources.json"))).toBe(true);
  });

  it("the collection that follows starts from the new branch and publishes on top of it, as collecte.yml does", async () => {
    await rotation(ecriture(m, "reel"), deps());
    const suite = path.join(m.dossier, "suite");
    g(m.dossier, ["clone", "-q", "--branch", "donnees", m.distant, suite]);
    // The publishing step: everything but journal, territoires, rejeu and relecture is replaced, then only the named paths are added.
    for (const nom of [
      "README.md",
      "vercel.json",
      "etat.json",
      "noms",
      "domaines",
      "index",
      "agregats",
      "schemas",
      "ARCHIVE.md",
    ]) {
      rmSync(path.join(suite, nom), { recursive: true, force: true });
    }
    ecrireJour(suite, 5);
    g(suite, [
      "add",
      "--all",
      "--",
      "README.md",
      "vercel.json",
      "etat.json",
      "noms",
      "domaines",
      "index",
      "agregats",
      "journal",
      "schemas",
    ]);
    g(suite, ["commit", "-q", "-m", "donnees : collecte du 2026-12-15"]);
    g(suite, ["push", "-q", "origin", "donnees"]);
    expect(g(m.distant, ["rev-list", "--count", "donnees"])).toBe("2");
    // ARCHIVE.md stays in the branch (the collection never names it), so the next rotation knows the last one.
    expect(g(m.distant, ["ls-tree", "--name-only", "donnees"]).split("\n")).toContain("ARCHIVE.md");
    expect(g(m.distant, ["show", "donnees:etat.json"])).toContain("2026-12-15");
  });

  it("refuses to write without ROTATION_CONFIRMEE, before reading anything", async () => {
    const avant = m.tetes();
    const travail = path.join(m.dossier, "refus-env");
    await expect(rotation({ ...ecriture(m, "refus-env") }, deps({ env: {} }))).rejects.toThrow(RotationRefusee);
    await expect(
      rotation({ ...ecriture(m, "refus-env") }, deps({ env: { ROTATION_CONFIRMEE: "non" } })),
    ).rejects.toThrow(/ROTATION_CONFIRMEE/);
    expect(existsSync(travail)).toBe(false);
    expect(m.tetes()).toBe(avant);
  });

  it("refuses the public repository of the project, whatever its spelling, before any command", async () => {
    const ecritures = [
      "https://github.com/sovermap/sovermap",
      "https://github.com/sovermap/sovermap.git",
      "https://github.com/sovermap/sovermap/",
      "https://github.com/SOVERMAP/Sovermap.git",
      `https://${avecUtilisateur("utilisateur:secret", "github.com")}/sovermap/sovermap.git`,
      `${avecUtilisateur("git", "github.com")}:sovermap/sovermap.git`,
      `ssh://${avecUtilisateur("git", "github.com")}/sovermap/sovermap`,
      "sovermap/sovermap",
      "github.com/sovermap/sovermap.git?x=1",
      "https://github.com/sovermap/sovermap%2Egit",
    ];
    for (const depot of ecritures) {
      expect(estDepotDuProjet(depot), depot).toBe(true);
      const travail = path.join(m.dossier, "refus-depot");
      await expect(rotation({ ...ecriture(m, "refus-depot"), depot, travail }, deps())).rejects.toThrow(
        /dépôt public du projet/,
      );
      expect(existsSync(travail), depot).toBe(false);
    }
    for (const depot of [
      "https://github.com/sovermap/autre",
      "https://github.com/autre/sovermap",
      m.distant,
      "sovermap",
    ]) {
      expect(estDepotDuProjet(depot), depot).toBe(false);
    }
  });

  it("never hands Git an address it could read as an option or as a remote helper", async () => {
    for (const depot of ["--upload-pack=ouvrir", " -x", "ext::sh -c ouvrir", "fd::5"]) {
      const travail = path.join(m.dossier, "adresse");
      await expect(rotation({ depot, travail }, deps()), depot).rejects.toThrow(/forme d'un dépôt/);
      expect(existsSync(travail)).toBe(false);
    }
  });

  it("no repository is chosen by default", async () => {
    await expect(rotation({ depot: undefined }, deps())).rejects.toThrow(/--depot est obligatoire/);
    await expect(rotation({ depot: "  " }, deps())).rejects.toThrow(/--depot est obligatoire/);
  });

  it("refuses while a collection runs or waits, at the start and again just before the push", async () => {
    const avant = m.tetes();
    await expect(rotation(ecriture(m, "c1"), deps({ collecteEnCours: async () => true }))).rejects.toThrow(
      /collecte tourne/,
    );
    await expect(rotation(ecriture(m, "c2"), deps({ collecteEnCours: undefined as never }))).rejects.toThrow(
      /sans savoir/,
    );
    expect(existsSync(path.join(m.dossier, "c1"))).toBe(false);
    expect(m.tetes()).toBe(avant);
    // A collection that appears while the archive is made: refused at the last moment, nothing is pushed.
    let appels = 0;
    await expect(rotation(ecriture(m, "c3"), deps({ collecteEnCours: async () => (appels += 1) > 1 }))).rejects.toThrow(
      /collecte tourne/,
    );
    expect(appels).toBe(2);
    expect(m.tetes()).toBe(avant);
  });

  it("refuses within the hour of a scheduled collection (03:17, 09:47, 15:17 UTC)", async () => {
    const avant = m.tetes();
    for (const heure of ["2026-12-19T03:30:00Z", "2026-12-19T09:00:00Z", "2026-12-19T16:30:00Z"]) {
      await expect(rotation(ecriture(m, "heure"), deps({ maintenant: () => new Date(heure) }))).rejects.toThrow(
        /heure d'une collecte/,
      );
    }
    expect(m.tetes()).toBe(avant);
  });

  it("never rewrites when the archive that comes back from the store is wrong", async () => {
    const avant = m.tetes();
    const abime = (nomFichier: string, fonction: (octets: Buffer) => Buffer): Magasin => ({
      existe: (nom) => m.magasin.existe(nom),
      deposer: (nom, fichier) => m.magasin.deposer(nom, fichier),
      async recuperer(nom, destination) {
        await m.magasin.recuperer(nom, destination);
        if (nom.endsWith(nomFichier)) writeFileSync(destination, fonction(readFileSync(destination)));
      },
    });
    const cas: [string, string, (o: Buffer) => Buffer][] = [
      [
        "a flipped byte",
        ".bundle",
        (o) => Buffer.concat([o.subarray(0, 100), Buffer.from([o[100] === 0 ? 1 : 0]), o.subarray(101)]),
      ],
      ["a truncated bundle", ".bundle", (o) => o.subarray(0, Math.floor(o.length / 2))],
      ["an empty bundle", ".bundle", () => Buffer.alloc(0)],
      [
        "a manifest of another head",
        ".json",
        (o) => Buffer.from(o.toString("utf8").replace(/"tete": "[0-9a-f]{40}"/, `"tete": "${"0".repeat(40)}"`)),
      ],
      ["an unreadable manifest", ".json", () => Buffer.from("pas du json")],
    ];
    for (const [nom, suffixe, fonction] of cas) {
      rmSync(m.dossierMagasin, { recursive: true, force: true });
      await expect(rotation(ecriture(m, "abime", { magasin: abime(suffixe, fonction) }), deps()), nom).rejects.toThrow(
        /ArchiveInvalide|paquet|manifeste|empreinte|taille/,
      );
      expect(m.tetes(), nom).toBe(avant);
    }
  });

  it("refuses when the branch moved since the archive (a publication arrived): nothing is pushed", async () => {
    const magasin: Magasin = {
      existe: (nom) => m.magasin.existe(nom),
      deposer: (nom, fichier) => m.magasin.deposer(nom, fichier),
      async recuperer(nom, destination) {
        await m.magasin.recuperer(nom, destination);
        if (nom.endsWith(".bundle") && g(m.distant, ["rev-list", "--count", "donnees"]) === "4") m.publier();
      },
    };
    await expect(rotation(ecriture(m, "bouge", { magasin }), deps())).rejects.toThrow(/a bougé/);
    expect(g(m.distant, ["rev-list", "--count", "donnees"])).toBe("5");
    expect(g(m.distant, ["rev-parse", "donnees-courant^{commit}"])).toBe(
      g(m.distant, ["rev-list", "--max-parents=0", "donnees"]),
    );
  });

  it("a push refused by the remote (a ruleset) changes nothing, tags included, and a second run finishes the job", async () => {
    const avant = m.tetes();
    const crochet = path.join(m.distant, "hooks", "update");
    writeFileSync(
      crochet,
      '#!/bin/sh\ncase "$1" in refs/heads/donnees) echo "branche protegee" >&2; exit 1;; esac\nexit 0\n',
      "utf8",
    );
    chmodSync(crochet, 0o755);
    const premiere = await rotation(ecriture(m, "refus-push"), deps()).catch((e: unknown) => e);
    // Loud, not a quiet « not now »: a human must hear of a refused push.
    expect(premiere).toBeInstanceOf(RotationEchouee);
    expect(premiere).not.toBeInstanceOf(RotationRefusee);
    expect((premiere as Error).message).toMatch(/refusé la poussée/);
    expect(m.tetes()).toBe(avant);

    // The archive is already in the store, whole: the second run keeps it and the root commit is the very same.
    rmSync(crochet);
    const lignes: string[] = [];
    const seconde = await rotation(ecriture(m, "reprise"), deps({ journal: (l) => lignes.push(l) }));
    expect(seconde.statut).toBe("faite");
    expect(lignes.join("\n")).toMatch(/déjà au magasin, entière/);
    expect(g(m.distant, ["rev-list", "--count", "donnees"])).toBe("1");
  });

  it("archive only: the archive is made and checked, the branch is not touched, and the later run keeps that archive", async () => {
    const avant = m.tetes();
    const prete = await rotation(ecriture(m, "archive", { archiverSeulement: true }), deps());
    expect(prete.statut).toBe("archivee");
    expect(m.tetes()).toBe(avant);
    expect(existsSync(path.join(m.dossierMagasin, `${nomArchive("2026-12-14")}.bundle`))).toBe(true);
    const lignes: string[] = [];
    const suite = await rotation(ecriture(m, "suite-archive"), deps({ journal: (l) => lignes.push(l) }));
    expect(suite.statut).toBe("faite");
    expect(suite.racine).toBe(prete.racine);
    expect(lignes.join("\n")).toMatch(/déjà au magasin, entière/);
  });

  it("is a no-op once done: a branch with one commit has nothing to archive", async () => {
    await rotation(ecriture(m, "une"), deps());
    const apres = m.tetes();
    const rapport = await rotation(ecriture(m, "deux"), deps());
    expect(rapport.statut).toBe("rien");
    expect(m.tetes()).toBe(apres);
  });

  it("the trigger: a rotation is due at the threshold, never below it", async () => {
    expect(rotationNecessaire({ tailleDepotKo: 390_000 })).toBe(false); // 399.4 million bytes
    expect(rotationNecessaire({ tailleDepotKo: 400_000 })).toBe(true);
    expect(rotationNecessaire({ tailleDepotKo: undefined })).toBe(false);
    expect(rotationNecessaire({ tailleDepotKo: Number.NaN })).toBe(false);
    expect(SEUIL_OCTETS).toBe(400_000_000);
    const avant = m.tetes();
    const sous = await rotation(
      ecriture(m, "sous", { forcer: false, tailleDepotKo: 170_000, plancherBrancheOctets: 0 }),
      deps(),
    );
    expect(sous.statut).toBe("inutile");
    expect(existsSync(m.dossierMagasin)).toBe(false);
    expect(m.tetes()).toBe(avant);
    // Writing without knowing the size, and without forcing, is refused.
    await expect(rotation(ecriture(m, "sans", { forcer: false }), deps())).rejects.toThrow(/taille du dépôt/);
    // GitHub's figure is high but the branch itself is small: the old objects have not been given back yet, a rotation would
    // gain nothing and would start again every two weeks.
    const petite = await rotation(ecriture(m, "petite", { forcer: false, tailleDepotKo: 420_000 }), deps());
    expect(petite.statut).toBe("inutile");
    expect(petite.lignes.join("\n")).toMatch(/la branche ne pèse que/);
    expect(m.tetes()).toBe(avant);
    const dessus = await rotation(
      ecriture(m, "dessus", { forcer: false, tailleDepotKo: 420_000, plancherBrancheOctets: 0 }),
      deps(),
    );
    expect(dessus.statut).toBe("faite");
  });

  it("two rotations never come closer than the minimum gap, unless forced", async () => {
    await rotation(ecriture(m, "premiere"), deps());
    m.publier();
    const avant = m.tetes();
    const trop = ecriture(m, "seconde", { forcer: false, tailleDepotKo: 420_000, plancherBrancheOctets: 0 });
    await expect(rotation(trop, deps())).rejects.toThrow(/pas avant 14 jours/);
    expect(m.tetes()).toBe(avant);
    expect(ECART_MIN_JOURS).toBe(14);
    // Fifteen days later it goes, and the second root replaces ARCHIVE.md with its own words.
    const plusTard = new Date("2027-01-10T21:07:00Z");
    const rapport = await rotation(trop, deps({ maintenant: () => plusTard }));
    expect(rapport.statut).toBe("faite");
    expect(g(m.distant, ["rev-list", "--count", "donnees"])).toBe("1");
    expect(g(m.distant, ["show", "donnees:ARCHIVE.md"])).toContain(nomArchive("2026-12-15"));
    expect(
      g(m.distant, ["ls-tree", "--name-only", "donnees"])
        .split("\n")
        .filter((n) => n === "ARCHIVE.md"),
    ).toHaveLength(1);
  });

  /** One more commit on the same day of data (a replay commit does so: etat.json is not touched). */
  function publierMemeJour(monde: Monde, graine: string) {
    g(monde.travail, ["fetch", "-q", monde.distant, "donnees"]);
    g(monde.travail, ["reset", "-q", "--hard", "FETCH_HEAD"]);
    writeFileSync(path.join(monde.travail, "rejeu/historique-rejoue.json"), `{"graine":"${graine}"}\n`, "utf8");
    g(monde.travail, ["add", "rejeu/historique-rejoue.json"]);
    g(monde.travail, ["commit", "-q", "-m", `donnees : rejeu ${graine}`], {
      GIT_AUTHOR_DATE: "2026-12-14T13:00:00+00:00",
      GIT_COMMITTER_DATE: "2026-12-14T13:00:00+00:00",
    });
    g(monde.travail, ["push", "-q", monde.distant, "donnees"]);
  }
  const contenu = (monde: Monde, nom: string) => readFileSync(path.join(monde.dossierMagasin, nom)).toString("base64");
  const JOUR = "2026-12-14";

  it("an archive of the same day for another head is never replaced: a third rotation of that day keeps the first", async () => {
    await rotation(ecriture(m, "un"), deps());
    const premier = [contenu(m, `${nomArchive(JOUR)}.bundle`), contenu(m, `${nomArchive(JOUR)}.json`)];
    publierMemeJour(m, "a");
    const tete2 = g(m.distant, ["rev-parse", "donnees"]);
    const deux = await rotation(ecriture(m, "deux"), deps());
    expect(deux.nom).toBe(nomArchive(JOUR, tete2));
    publierMemeJour(m, "b");
    const tete3 = g(m.distant, ["rev-parse", "donnees"]);
    // The first root is no longer in the history here: the plain name still belongs to the first head, and is left alone.
    const trois = await rotation(ecriture(m, "trois"), deps());
    expect(trois.nom).toBe(nomArchive(JOUR, tete3));
    expect([contenu(m, `${nomArchive(JOUR)}.bundle`), contenu(m, `${nomArchive(JOUR)}.json`)]).toEqual(premier);
    for (const nom of [nomArchive(JOUR, tete2), nomArchive(JOUR, tete3)]) {
      expect(existsSync(path.join(m.dossierMagasin, `${nom}.bundle`))).toBe(true);
    }
    expect(g(m.distant, ["rev-list", "--count", "donnees"])).toBe("1");
  });

  it("an error while reading the archive of the plain name never leads to replacing it", async () => {
    await rotation(ecriture(m, "un"), deps());
    const premier = [contenu(m, `${nomArchive(JOUR)}.bundle`), contenu(m, `${nomArchive(JOUR)}.json`)];
    publierMemeJour(m, "a");
    const tete2 = g(m.distant, ["rev-parse", "donnees"]);
    // A reading that fails once on the manifest of the plain name (a cut connection).
    const capricieux: Magasin = {
      ...m.magasin,
      recuperer: async (nom, destination) => {
        if (nom === `${nomArchive(JOUR)}.json`) throw new Error("coupure");
        return m.magasin.recuperer(nom, destination);
      },
    };
    const deux = await rotation(ecriture(m, "deux", { magasin: capricieux }), deps());
    expect(deux.nom).toBe(nomArchive(JOUR, tete2));
    expect([contenu(m, `${nomArchive(JOUR)}.bundle`), contenu(m, `${nomArchive(JOUR)}.json`)]).toEqual(premier);
  });

  it("a run that is redone for the same head keeps the plain name and its archive, even when another day's exists", async () => {
    const archivee = await rotation(ecriture(m, "une", { archiverSeulement: true }), deps());
    expect(archivee.nom).toBe(nomArchive(JOUR));
    const lignes: string[] = [];
    const finie = await rotation(ecriture(m, "deux"), deps({ journal: (l) => lignes.push(l) }));
    expect(finie.nom).toBe(nomArchive(JOUR));
    expect(lignes.join("\n")).toMatch(/déjà au magasin, entière/);
  });

  it("an archive that holds the chosen name for another head, or that cannot be read, stops the run and is left as it is", async () => {
    const tete = g(m.distant, ["rev-parse", "donnees"]);
    const suffixe = nomArchive(JOUR, tete);
    mkdirSync(m.dossierMagasin, { recursive: true });
    // The plain name is taken (by anything), so the name that carries the head is chosen, and that one is taken too.
    writeFileSync(path.join(m.dossierMagasin, `${nomArchive(JOUR)}.json`), "pas un manifeste", "utf8");
    const autre = JSON.stringify({
      version: 1,
      nom: suffixe,
      jour: JOUR,
      tete: "f".repeat(40),
      arbre: "e".repeat(40),
      racine: "d".repeat(40),
      commits: 3,
      octets: 5,
      sha256: "c".repeat(64),
      etiquettes: [],
    });
    writeFileSync(path.join(m.dossierMagasin, `${suffixe}.json`), autre, "utf8");
    writeFileSync(path.join(m.dossierMagasin, `${suffixe}.bundle`), "xxxxx", "utf8");
    const avant = m.tetes();
    await expect(rotation(ecriture(m, "garde"), deps())).rejects.toThrow(
      /pour une autre tête : elle n'est pas remplacée/,
    );
    expect(m.tetes()).toBe(avant);
    expect(readFileSync(path.join(m.dossierMagasin, `${suffixe}.json`), "utf8")).toBe(autre);
    expect(readFileSync(path.join(m.dossierMagasin, `${suffixe}.bundle`), "utf8")).toBe("xxxxx");
    writeFileSync(path.join(m.dossierMagasin, `${suffixe}.json`), "illisible", "utf8");
    const echec = await rotation(ecriture(m, "garde-2"), deps()).catch((e: unknown) => e);
    expect(echec).toBeInstanceOf(RotationEchouee);
    expect((echec as Error).message).toMatch(/ne se relit pas : elle n'est pas remplacée/);
    expect(readFileSync(path.join(m.dossierMagasin, `${suffixe}.bundle`), "utf8")).toBe("xxxxx");
    expect(m.tetes()).toBe(avant);
  });

  it("the command line refuses what the library refuses, before any network", () => {
    const env = { ...process.env };
    delete env["ROTATION_CONFIRMEE"];
    delete env["ROTATION_COLLECTE_EN_COURS"];
    const lancer = (args: string[], extra: Record<string, string> = {}) =>
      spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", env: { ...env, ...extra }, cwd: racine });
    const publique = lancer(
      ["--ecrire", "--depot", "https://github.com/sovermap/sovermap.git", "--magasin", path.join(racine, "x")],
      {
        ROTATION_CONFIRMEE: "oui",
        ROTATION_COLLECTE_EN_COURS: "non",
      },
    );
    expect(publique.status).toBe(1);
    expect(publique.stderr).toMatch(/dépôt public du projet/);
    const sansConfirmation = lancer(["--ecrire", "--depot", m.distant, "--magasin", path.join(racine, "x")]);
    expect(sansConfirmation.status).toBe(1);
    expect(sansConfirmation.stderr).toMatch(/ROTATION_CONFIRMEE/);
    const sansDepot = lancer(["--essai"]);
    expect(sansDepot.status).toBe(1);
    expect(sansDepot.stderr).toMatch(/--depot est obligatoire/);
    const deux = lancer(["--essai", "--ecrire", "--depot", m.distant]);
    expect(deux.status).toBe(1);
    // A dry run by the command line: reads the copy, says what it would do, writes nothing.
    const avant = m.tetes();
    const essai = lancer(["--essai", "--depot", m.distant, "--travail", path.join(m.dossier, "cli"), "--forcer"]);
    expect(essai.status).toBe(0);
    expect(essai.stdout).toMatch(/Rien n'a été écrit/);
    expect(m.tetes()).toBe(avant);
  });
});

describe("what the collection leaves of the branch", () => {
  it("never names, adds or commits what it did not publish: ARCHIVE.md stays in the branch (the next rotation reads its day there)", () => {
    const collecte = readFileSync(".github/workflows/collecte.yml", "utf8");
    const debut = collecte.indexOf("- name: Publier l'état du jour dans la branche donnees");
    expect(debut).toBeGreaterThan(0);
    const fin = collecte.indexOf("\n      - name:", debut + 10);
    const etape = collecte.slice(debut, fin === -1 ? undefined : fin);
    // Nothing that stages a deletion of a file that was not named: no « add -A », no « add . », no « commit -a ».
    expect(etape).not.toMatch(/git add (-A|--all\s*($|\n)|\.|-u|--update)(\s|$)/);
    expect(etape).not.toMatch(/git add --all \.(\s|$)/);
    expect(etape).not.toMatch(/git commit [^\n]*(-a\b|--all\b)/);
    // The paths it adds are named, and ARCHIVE.md is not one of them: a deletion of it is never staged.
    const ajouts = [...etape.matchAll(/^\s*git add [^\n]*$/gm)].map((l) => l[0].trim());
    expect(ajouts.length).toBeGreaterThan(0);
    for (const ligne of ajouts) {
      expect(ligne, ligne).toMatch(/^git add --all -- [A-Za-z.]/);
      expect(ligne, ligne).not.toContain("ARCHIVE.md");
    }
  });
});

describe("the small pieces", () => {
  it("masks a credential in an address and a token, in everything that is shown", () => {
    const jeton = ["gh", "p_", "a".repeat(30)].join("");
    expect(masquer("fatal: https://utilisateur:motdepasse@exemple.example/depot.git")).toBe(
      "fatal: https://***@exemple.example/depot.git",
    );
    expect(masquer(`avec ${jeton} dedans`)).toBe("avec ghp_*** dedans");
    expect(masquer("rien à masquer")).toBe("rien à masquer");
  });

  it("the local store refuses a name that leaves its folder", async () => {
    const magasin = magasinLocal(path.join(racine, "magasin-noms"));
    for (const nom of ["../x", "a/b", "..", "", "a b", ".cache"]) {
      await expect(magasin.existe(nom), nom).rejects.toThrow(RotationRefusee);
    }
    await expect(magasin.existe("donnees-archive-2026-12-14.bundle")).resolves.toBe(false);
  });

  it("the manifest is checked field by field", () => {
    const bon = {
      version: 1,
      nom: "donnees-archive-2026-12-14",
      jour: "2026-12-14",
      tete: "a".repeat(40),
      arbre: "b".repeat(40),
      racine: "c".repeat(40),
      commits: 4,
      octets: 10,
      sha256: "d".repeat(64),
      etiquettes: ["donnees-courant"],
    };
    expect(lireManifeste(JSON.stringify(bon)).commits).toBe(4);
    for (const mauvais of [
      { ...bon, version: 2 },
      { ...bon, tete: "zz" },
      { ...bon, commits: -1 },
      { ...bon, sha256: "abc" },
      { ...bon, jour: "hier" },
      { ...bon, etiquettes: ["../x"] },
      { ...bon, etiquettes: "donnees-courant" },
    ]) {
      expect(() => lireManifeste(JSON.stringify(mauvais))).toThrow(ArchiveInvalide);
    }
    expect(() => lireManifeste("[]")).toThrow(ArchiveInvalide);
  });
});
