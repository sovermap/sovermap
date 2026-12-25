// The planned merge of Dependabot (scripts/fusion/, .github/workflows/fusion-planifiee.yml): the rules, pure, then the
// turn that gathers the facts from a made-up GitHub. No network, no real token.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ATTENTE_AVANT_RATTRAPAGE_HEURES,
  adresseDeLArchive,
  AUTEUR_DES_MISES_A_JOUR,
  CHAMPS_CONNUS,
  changementsDuVerrou,
  nomDansLAdresse,
  CONTROLES_EXIGES,
  corrigeUnAvis,
  dansLaFenetreDeFusion,
  DEBUT_DE_LA_FENETRE_MINUTES,
  decider,
  demandeUnEssai,
  ESSAI_RETENU_HEURES,
  estPaquetDeLaCollecte,
  estUnIntervalleSimple,
  etatDeLEssai,
  etatDesControles,
  examinerMiseAJour,
  FERMETURE_JOURS,
  FIN_DE_LA_FENETRE_MINUTES,
  GARDES_DE_L_ESSAI,
  GARDES_SANS_OBJET_A_L_ESSAI,
  genreDeMiseAJour,
  ID_APPLICATION_ACTIONS,
  jourAttendu,
  LECTURE_ILLISIBLE_HEURES_MAX,
  manifesteSeulementMisAJour,
  nomDuPaquet,
  PAUSE_ENTRE_FUSIONS_HEURES,
  PHRASE_ESSAI_PARTIEL,
  RAISON_MAJEURE,
  refusDesCommits,
  relancesDeControles,
  TENTATIVES_MAX,
  TRAVAUX_DE_L_ESSAI,
  VALIDEUR_DES_COMMITS,
  type Controles,
  type Essai,
  type Manifeste,
  type PrAExaminer,
  type Verrou,
} from "../scripts/fusion/regles.mjs";
import {
  CHEMINS_DE_LA_COLLECTE,
  clientGithub,
  ecrireSorties,
  ErreurApi,
  recueillir,
  toutesLesPages,
} from "../scripts/fusion/tour.mjs";
import { PAQUETS_DE_LA_COLLECTE } from "../scripts/controle/regles.mjs";

const SHA = "a".repeat(40);
const utc = (texte: string) => new Date(`${texte}Z`);

describe("the window of a merge that touches the collection", () => {
  it("opens at 12:00 UTC and closes at 01:30 UTC: never from 02:00 to 12:00", () => {
    for (const [heure, attendu] of [
      ["2026-12-19T11:59:00", false],
      ["2026-12-19T12:00:00", true],
      ["2026-12-19T23:59:00", true],
      ["2026-12-20T00:00:00", true],
      ["2026-12-20T01:29:00", true],
      ["2026-12-20T01:30:00", false],
      ["2026-12-20T02:00:00", false],
      ["2026-12-20T03:17:00", false],
      ["2026-12-20T09:47:00", false],
    ] as const) {
      expect(dansLaFenetreDeFusion(utc(heure)), heure).toBe(attendu);
    }
  });

  it("wants today's publication from 12:00 UTC, and yesterday's after midnight (the next collection is at 03:17)", () => {
    expect(jourAttendu(utc("2026-12-19T12:41:00"))).toBe("2026-12-19");
    expect(jourAttendu(utc("2026-12-19T23:50:00"))).toBe("2026-12-19");
    expect(jourAttendu(utc("2026-12-20T00:41:00"))).toBe("2026-12-19");
    expect(jourAttendu(utc("2026-01-01T00:41:00"))).toBe("2025-12-31");
  });
});

describe("what a package is", () => {
  it("names a package from its key in the lock file, nested ones included", () => {
    expect(nomDuPaquet("node_modules/hyparquet")).toBe("hyparquet");
    expect(nomDuPaquet("node_modules/@esbuild/linux-x64")).toBe("@esbuild/linux-x64");
    expect(nomDuPaquet("node_modules/a/node_modules/@b/c")).toBe("@b/c");
    expect(nomDuPaquet("")).toBeNull();
  });

  it("knows the packages the collection runs on, by the list of the daily check (@esbuild/* too)", () => {
    for (const nom of [
      "dns-packet",
      "@leichtgewicht/ip-codec",
      "hyparquet",
      "tsx",
      "esbuild",
      "fsevents",
      "@esbuild/linux-x64",
    ]) {
      expect(estPaquetDeLaCollecte(nom), nom).toBe(true);
    }
    for (const nom of ["next", "react", "esbuild-wasm", "tsx-extra", "@types/node", "typescript"]) {
      expect(estPaquetDeLaCollecte(nom), nom).toBe(false);
    }
    expect(PAQUETS_DE_LA_COLLECTE).toContain("hyparquet");
  });

  it("reads the kind of a step between two versions, and refuses to guess", () => {
    expect(genreDeMiseAJour("1.2.3", "1.2.4")).toBe("corrective");
    expect(genreDeMiseAJour("1.2.3", "1.3.0")).toBe("mineure");
    expect(genreDeMiseAJour("1.2.3", "2.0.0")).toBe("majeure");
    // Never a step backwards, no step, a pre-release, a word that is no version.
    for (const [avant, apres] of [
      ["1.2.3", "1.2.2"],
      ["1.2.3", "1.2.3"],
      ["2.0.0", "1.9.9"],
      ["1.2.3", "1.3.0-rc.1"],
      ["1.2.3-rc.1", "1.2.3"],
      ["1.2.3", "latest"],
    ] as const) {
      expect(genreDeMiseAJour(avant, apres), `${avant} → ${apres}`).toBe("inconnu");
    }
  });

  it("reads no version that has a leading zero: « 01.0.1 » is no release, whatever it stands for", () => {
    for (const mauvaise of ["01.0.1", "1.00.1", "1.0.01", "00.0.1", "001.2.3", "1.2.03"]) {
      expect(genreDeMiseAJour("1.0.0", mauvaise), mauvaise).toBe("inconnu");
      expect(genreDeMiseAJour(mauvaise, "9.9.9"), mauvaise).toBe("inconnu");
    }
    expect(manifesteSeulementMisAJour(manifeste({ a: "1.0.0" }), manifeste({ a: "01.0.1" }))).toMatchObject({
      ok: false,
      raison: "package.json donne une version qui n'est pas exacte",
    });
    // Zero itself is a number, and so is a long one.
    expect(genreDeMiseAJour("0.0.0", "0.0.1")).toBe("corrective");
    expect(genreDeMiseAJour("1.0.0", "1.10.20")).toBe("mineure");
    expect(genreDeMiseAJour("10.20.30", "10.20.31")).toBe("corrective");
  });
});

const entree = (version: string, extra: Record<string, unknown> = {}) => ({
  version,
  resolved: `https://registry.npmjs.org/x/-/x-${version}.tgz`,
  integrity: `sha512-${version}`,
  ...extra,
});
// An entry's archive is the one of the package that its key names, as npm writes it.
const verrou = (paquets: Record<string, ReturnType<typeof entree>>): Verrou => ({
  lockfileVersion: 3,
  packages: {
    "": { version: "0.1.0" },
    ...Object.fromEntries(
      Object.entries(paquets).map(([cle, e]) => {
        const nom = cle.slice(cle.lastIndexOf("node_modules/") + "node_modules/".length);
        const fichier = nom.slice(nom.lastIndexOf("/") + 1);
        return [cle, { ...e, resolved: e.resolved.replace(`/x/-/x-`, `/${nom}/-/${fichier}-`) }];
      }),
    ),
  },
});
const manifeste = (dependances: Record<string, string>, autre: Record<string, unknown> = {}): Manifeste => ({
  name: "sovermap",
  scripts: { build: "next build" },
  dependencies: dependances,
  devDependencies: { vitest: "5.1.2" },
  ...autre,
});
const FICHIERS = ["package.json", "package-lock.json"];

describe("a trial of the collection, asked for only when it proves something", () => {
  const avant = verrou({ "node_modules/hyparquet": entree("1.34.2"), "node_modules/next": entree("16.5.2") });
  const demande = (
    paquets: Record<string, ReturnType<typeof entree>>,
    options: { fichiers?: string[]; apres?: Manifeste; verrouApres?: Partial<Verrou> } = {},
  ) =>
    demandeUnEssai({
      fichiers: options.fichiers ?? FICHIERS,
      manifeste: { avant: manifeste({ next: "16.5.2" }), apres: options.apres ?? manifeste({ next: "16.5.3" }) },
      verrou: { avant, apres: { ...verrou(paquets), ...options.verrouApres } },
    });
  const hyparquet = { "node_modules/hyparquet": entree("1.34.2") };

  it("is not asked for by packages that the collection does not run on: a patch, a major version, an addition", () => {
    expect(demande({ ...hyparquet, "node_modules/next": entree("16.5.3") })).toBe(false);
    expect(demande({ ...hyparquet, "node_modules/next": entree("17.0.0") })).toBe(false);
    expect(demande({ ...hyparquet, "node_modules/next": entree("16.5.2"), "node_modules/a": entree("1.0.0") })).toBe(
      false,
    );
    // Files that the workflow does not watch change nothing to it.
    expect(
      demande({ ...hyparquet, "node_modules/next": entree("16.5.3") }, { fichiers: [...FICHIERS, "docs/a.md"] }),
    ).toBe(false);
  });

  it("is asked for by a package that the collection runs on, however deep it is, and by the collection's own files", () => {
    const next = { "node_modules/next": entree("16.5.2") };
    expect(demande({ ...next, "node_modules/hyparquet": entree("1.34.3") })).toBe(true);
    expect(demande(next)).toBe(true); // removed
    expect(demande({ ...next, ...hyparquet, "node_modules/a/node_modules/@esbuild/linux-x64": entree("0.28.3") })).toBe(
      true,
    );
    // A key of another name that fetches the archive of one of them.
    const deguise = { ...entree("1.35.0"), name: "hyparquet" };
    expect(demande({ ...next, ...hyparquet, "node_modules/inoffensif": deguise })).toBe(true);
    const deLaCollecte = ["pipeline/garde.ts", "referentiels/pays.json", ".github/workflows/collecte.yml"];
    // What its code runs with: the version of Node.js, npm's settings, the compiler's.
    for (const f of [...deLaCollecte, ".nvmrc", ".npmrc", "tsconfig.json"]) {
      expect(demande({ ...hyparquet, ...next }, { fichiers: [...FICHIERS, f] }), f).toBe(true);
    }
    expect(demande({ ...hyparquet, ...next }, { fichiers: [...FICHIERS, "e2e/tsconfig.json"] })).toBe(false);
  });

  it("is asked for when the two files change more than versions, and when they cannot be read", () => {
    const paquets = { ...hyparquet, "node_modules/next": entree("16.5.3") };
    expect(demande(paquets, { apres: manifeste({ next: "16.5.3" }, { overrides: { a: "1.0.0" } }) })).toBe(true);
    expect(demande(paquets, { verrouApres: { lockfileVersion: 4 } })).toBe(true);
    expect(demande(paquets, { fichiers: [] })).toBe(true);
    const illisible = { avant: {}, apres: {} };
    expect(demandeUnEssai({ fichiers: FICHIERS, manifeste: null, verrou: null })).toBe(true);
    expect(demandeUnEssai({ fichiers: FICHIERS, manifeste: illisible, verrou: illisible })).toBe(true);
  });

  it("is read by the workflow from the merge that GitHub checks out", { timeout: 60_000 }, () => {
    const dossier = mkdtempSync(path.join(tmpdir(), "essai-utile-"));
    const script = path.join(process.cwd(), "scripts", "fusion", "essai-utile.mjs");
    const git = (...mots: string[]) => {
      const lu = spawnSync(
        "git",
        ["-c", "user.name=essai", "-c", "user.email=essai", "-c", "commit.gpgsign=false", ...mots],
        {
          cwd: dossier,
          encoding: "utf8",
        },
      );
      expect(lu.status, `git ${mots.join(" ")} : ${lu.stderr}`).toBe(0);
    };
    const ecrire = (hyparquetEn: string, nextEn: string) => {
      writeFileSync(path.join(dossier, "package.json"), JSON.stringify(manifeste({ next: nextEn })));
      const lu = verrou({ "node_modules/hyparquet": entree(hyparquetEn), "node_modules/next": entree(nextEn) });
      writeFileSync(path.join(dossier, "package-lock.json"), JSON.stringify(lu));
    };
    const reponse = () => spawnSync(process.execPath, [script], { cwd: dossier, encoding: "utf8" }).stdout.trim();
    const fusion = (nom: string, hyparquetEn: string, nextEn: string) => {
      git("checkout", "-q", "-b", nom, "base");
      ecrire(hyparquetEn, nextEn);
      git("commit", "-q", "-a", "-m", nom);
      git("checkout", "-q", "--detach", "base");
      git("merge", "-q", "--no-ff", "-m", "merge", nom);
    };
    try {
      git("init", "-q");
      git("checkout", "-q", "-b", "base");
      ecrire("1.34.2", "16.5.2");
      git("add", "package.json", "package-lock.json");
      git("commit", "-q", "-m", "base");
      // No first parent to read: a trial.
      expect(reponse()).toBe("utile=oui");
      fusion("next", "1.34.2", "16.5.3");
      expect(reponse()).toBe("utile=non");
      fusion("hyparquet", "1.34.3", "16.5.2");
      expect(reponse()).toBe("utile=oui");
      // A file of the collection moved elsewhere, without a change, is a change of the collection.
      git("checkout", "-q", "base");
      mkdirSync(path.join(dossier, "pipeline"));
      writeFileSync(path.join(dossier, "pipeline", "garde.ts"), "export const garde = 1;\n".repeat(20));
      git("add", "pipeline/garde.ts");
      git("commit", "-q", "-m", "garde");
      git("checkout", "-q", "-b", "deplace", "base");
      ecrire("1.34.2", "16.5.3");
      mkdirSync(path.join(dossier, "scripts"));
      git("mv", "pipeline/garde.ts", "scripts/garde.ts");
      git("commit", "-q", "-a", "-m", "deplace");
      git("checkout", "-q", "--detach", "base");
      git("merge", "-q", "--no-ff", "-m", "merge", "deplace");
      expect(reponse()).toBe("utile=oui");
    } finally {
      rmSync(dossier, { recursive: true, force: true });
    }
  });
});

describe("what an update of Dependabot changes, read from its files", () => {
  const avant = verrou({ "node_modules/hyparquet": entree("1.34.2"), "node_modules/next": entree("16.5.2") });

  it("changes the lock file's packages, one line for each", () => {
    const apres = verrou({
      "node_modules/hyparquet": entree("1.35.0"),
      "node_modules/next": entree("16.5.2"),
      "node_modules/nouveau": entree("1.0.0"),
    });
    expect(changementsDuVerrou(avant, apres).map((c) => [c.nom, c.avant, c.apres])).toEqual([
      ["hyparquet", "1.34.2", "1.35.0"],
      ["nouveau", null, "1.0.0"],
    ]);
  });

  it("accepts a minor update of what the collection runs on, and says so", () => {
    const apres = verrou({ "node_modules/hyparquet": entree("1.35.0"), "node_modules/next": entree("16.5.2") });
    const lu = examinerMiseAJour({
      fichiers: FICHIERS,
      manifeste: { avant: manifeste({ hyparquet: "1.34.2" }), apres: manifeste({ hyparquet: "1.35.0" }) },
      verrou: { avant, apres },
    });
    expect(lu).toEqual({ ok: true, genre: "mineure", collecte: true });
  });

  it("accepts a patch of Next.js as an update that touches nothing of the collection", () => {
    const apres = verrou({ "node_modules/hyparquet": entree("1.34.2"), "node_modules/next": entree("16.5.3") });
    const lu = examinerMiseAJour({
      fichiers: FICHIERS,
      manifeste: { avant: manifeste({ next: "16.5.2" }), apres: manifeste({ next: "16.5.3" }) },
      verrou: { avant, apres },
    });
    expect(lu).toEqual({ ok: true, genre: "corrective", collecte: false });
  });

  it("sees a package of the collection that only changes underneath (a transitive security update)", () => {
    const sous = verrou({ "node_modules/@leichtgewicht/ip-codec": entree("2.0.4") });
    const sousApres = verrou({ "node_modules/@leichtgewicht/ip-codec": entree("2.0.5") });
    const lu = examinerMiseAJour({
      fichiers: ["package-lock.json"],
      manifeste: { avant: manifeste({}), apres: manifeste({}) },
      verrou: { avant: sous, apres: sousApres },
    });
    expect(lu).toEqual({ ok: true, genre: "corrective", collecte: true });
    // What the planned merge wants a trial for, the workflow measures.
    expect(
      demandeUnEssai({
        fichiers: ["package-lock.json"],
        manifeste: { avant: manifeste({}), apres: manifeste({}) },
        verrou: { avant: sous, apres: sousApres },
      }),
    ).toBe(true);
  });

  const refuse = (
    apres: Verrou,
    options: { fichiers?: string[]; avant?: Manifeste; apresManifeste?: Manifeste; verrouAvant?: Verrou } = {},
  ) =>
    examinerMiseAJour({
      fichiers: options.fichiers ?? FICHIERS,
      manifeste: {
        avant: options.avant ?? manifeste({ hyparquet: "1.34.2" }),
        apres: options.apresManifeste ?? manifeste({ hyparquet: "1.35.0" }),
      },
      verrou: { avant: options.verrouAvant ?? avant, apres },
    });

  it("never merges a major version, even a transitive one", () => {
    const lu = refuse(verrou({ "node_modules/hyparquet": entree("2.0.0"), "node_modules/next": entree("16.5.2") }));
    expect(lu.ok).toBe(false);
    expect(lu).toMatchObject({ raison: "une version majeure", genre: "majeure" });
    const dessous = refuse(
      verrou({ "node_modules/hyparquet": entree("1.35.0"), "node_modules/next": entree("17.0.0") }),
    );
    expect(dessous.ok).toBe(false);
  });

  it("refuses a pull request that changes another file than the manifest and its lock file", () => {
    const lu = refuse(verrou({ "node_modules/hyparquet": entree("1.35.0"), "node_modules/next": entree("16.5.2") }), {
      fichiers: [...FICHIERS, ".github/workflows/ci.yml"],
    });
    expect(lu.ok).toBe(false);
  });

  it("refuses a manifest that changes more than the versions of its dependencies", () => {
    const bon = verrou({ "node_modules/hyparquet": entree("1.35.0"), "node_modules/next": entree("16.5.2") });
    const script = refuse(bon, {
      apresManifeste: manifeste({ hyparquet: "1.35.0" }, { scripts: { build: "next build && curl x" } }),
    });
    expect(script).toMatchObject({ ok: false });
    const politique = refuse(bon, {
      apresManifeste: manifeste({ hyparquet: "1.35.0" }, { allowScripts: { esbuild: true } }),
    });
    expect(politique.ok).toBe(false);
    const ajout = refuse(bon, { apresManifeste: manifeste({ hyparquet: "1.35.0", autre: "1.0.0" }) });
    expect(ajout).toMatchObject({ ok: false, raison: "package.json ajoute ou retire une dépendance" });
    const plage = refuse(bon, { apresManifeste: manifeste({ hyparquet: "^1.35.0" }) });
    expect(plage).toMatchObject({ ok: false, raison: "package.json donne une version qui n'est pas exacte" });
    expect(manifesteSeulementMisAJour(manifeste({ a: "1.0.0" }), manifeste({ a: "1.0.1" })).ok).toBe(true);
  });

  it("refuses a package that does not come from npm's registry, or that brings an install script", () => {
    const ailleurs = refuse(
      verrou({
        "node_modules/hyparquet": entree("1.35.0", { resolved: "https://exemple.invalid/hyparquet.tgz" }),
        "node_modules/next": entree("16.5.2"),
      }),
    );
    expect(ailleurs).toMatchObject({ ok: false, raison: "un paquet ne vient pas du registre de npm" });
    const script = refuse(
      verrou({
        "node_modules/hyparquet": entree("1.35.0", { hasInstallScript: true }),
        "node_modules/next": entree("16.5.2"),
      }),
    );
    expect(script).toMatchObject({ ok: false, raison: "un paquet nouveau a un script d'installation" });
    // A package that already had one (esbuild, whose script the manifest's policy turns off) may be updated.
    const connu = verrou({ "node_modules/esbuild": entree("0.28.2", { hasInstallScript: true }) });
    const connuApres = verrou({ "node_modules/esbuild": entree("0.28.3", { hasInstallScript: true }) });
    expect(
      examinerMiseAJour({
        fichiers: FICHIERS,
        manifeste: { avant: manifeste({ esbuild: "0.28.2" }), apres: manifeste({ esbuild: "0.28.3" }) },
        verrou: { avant: connu, apres: connuApres },
      }),
    ).toEqual({ ok: true, genre: "corrective", collecte: true });
  });

  it("refuses a key that wears the name of one package and fetches the archive of another", () => {
    // The lock file before holds the key, so that only what is wrong with the archive is in question.
    const deja = (extra: Record<string, unknown> = {}) =>
      verrou({
        "node_modules/hyparquet": entree("1.34.2"),
        "node_modules/next": entree("16.5.2"),
        "node_modules/inoffensif": entree("1.0.0", extra),
      });
    const puis = (extra: Record<string, unknown>) =>
      verrou({
        "node_modules/hyparquet": entree("1.35.0"),
        "node_modules/next": entree("16.5.2"),
        "node_modules/inoffensif": entree("1.0.1", extra),
      });
    // An alias says its real name in « name »: even one whose archive is that package's is never taken, for a key says
    // the package that it holds and an alias is the way to hold another under a plain name.
    const alias = refuse(
      puis({ name: "dns-packet", resolved: "https://registry.npmjs.org/dns-packet/-/dns-packet-1.0.1.tgz" }),
      {
        verrouAvant: deja({
          name: "dns-packet",
          resolved: "https://registry.npmjs.org/dns-packet/-/dns-packet-1.0.0.tgz",
        }),
      },
    );
    expect(alias).toMatchObject({
      ok: false,
      raison: "le nom réel d'une entrée du verrou n'est pas celui de sa place",
    });
    const trompeur = refuse(puis({ resolved: "https://registry.npmjs.org/dns-packet/-/dns-packet-1.0.0.tgz" }), {
      verrouAvant: deja(),
    });
    expect(trompeur).toMatchObject({ ok: false, raison: "le nom d'un paquet ne correspond pas à son archive" });
    const sansNom = refuse(puis({ resolved: "https://registry.npmjs.org/inoffensif/-/../dns-packet-1.0.0.tgz" }), {
      verrouAvant: deja(),
    });
    expect(sansNom.ok).toBe(false);
    expect(nomDansLAdresse("https://registry.npmjs.org/@esbuild/linux-x64/-/linux-x64-0.28.3.tgz")).toBe(
      "@esbuild/linux-x64",
    );
    expect(nomDansLAdresse("https://registry.npmjs.org/a/-/a-1.0.0.tgz?x=1")).toBeNull();
    expect(nomDansLAdresse("https://exemple.invalid/a/-/a-1.0.0.tgz")).toBeNull();
  });

  it("refuses a lock file that changes nothing, or whose format changes", () => {
    expect(refuse(avant).ok).toBe(false);
    expect(refuse({ ...avant, lockfileVersion: 4 }).ok).toBe(false);
  });

  // The lock file of an update that is good, to which a trap is added: whatever the trap is, the whole update is refused.
  const bonne = () => verrou({ "node_modules/hyparquet": entree("1.35.0"), "node_modules/next": entree("16.5.2") });
  const avecEntree = (cle: string, valeur: unknown): Verrou => {
    const v = bonne();
    return { ...v, packages: { ...v.packages, [cle]: valeur } } as Verrou;
  };
  const sans = (cle: string): Verrou => {
    const v = bonne();
    const packages = { ...v.packages };
    delete packages[cle];
    return { ...v, packages };
  };
  /** The same pull request, but its « avant » holds the entry too (so that a change of it is a change). */
  const refuseSurEntree = (cle: string, avantEntree: unknown, apresEntree: unknown) => {
    const b = verrou({ "node_modules/hyparquet": entree("1.34.2"), "node_modules/next": entree("16.5.2") });
    const deAvant = {
      ...b,
      packages: { ...b.packages, ...(avantEntree === undefined ? {} : { [cle]: avantEntree }) },
    } as Verrou;
    return examinerMiseAJour({
      fichiers: FICHIERS,
      manifeste: { avant: manifeste({ hyparquet: "1.34.2" }), apres: manifeste({ hyparquet: "1.35.0" }) },
      verrou: { avant: deAvant, apres: avecEntree(cle, apresEntree) },
    });
  };
  const bundle = { version: "1.34.2", inBundle: true };

  it("refuses the whole update for one entry that is not a plain package of node_modules, wherever it is", () => {
    const lien = { version: "1.0.0", resolved: "vendor/evil", link: true };
    for (const [cle, valeur] of [
      ["vendor/evil", entree("1.0.0")], // a workspace, a link's target: not a package of node_modules
      ["node_modules/", entree("1.0.0")],
      ["node_modules/a/../../x", entree("1.0.0")],
      ["packages/a/node_modules/x", entree("1.0.0")],
      ["node_modules/lien", lien],
      ["node_modules/vide", null],
      ["node_modules/texte", "1.0.0"],
      ["node_modules/liste", [entree("1.0.0")]],
      ["node_modules/sans-version", { resolved: "https://registry.npmjs.org/x/-/x-1.0.0.tgz", integrity: "sha512-x" }],
      ["node_modules/version-nombre", { ...entree("1.0.0"), version: 1 }],
      ["node_modules/adresse-nombre", { ...entree("1.0.0"), resolved: 42 }],
      [
        "node_modules/sans-empreinte",
        { version: "1.0.0", resolved: "https://registry.npmjs.org/sans-empreinte/-/sans-empreinte-1.0.0.tgz" },
      ],
      ["node_modules/vieille-empreinte", { ...entree("1.0.0"), integrity: "sha1-abc" }],
    ] as const) {
      const lu = refuse(avecEntree(cle, valeur));
      expect(lu.ok, cle).toBe(false);
    }
    // The root of the lock file and its other fields may only repeat the manifest.
    expect(refuse({ ...bonne(), name: "autre" } as Verrou).ok).toBe(false);
    expect(refuse({ ...bonne(), requires: false } as Verrou).ok).toBe(false);
    expect(
      refuse({ ...bonne(), packages: { ...bonne().packages, "": { version: "0.1.0", engines: { node: "99" } } } }).ok,
    ).toBe(false);
    expect(refuse({ lockfileVersion: 3 } as Verrou).ok).toBe(false);
  });

  it("leaves alone an entry of an odd key that is exactly the same before and after, and refuses one that changed", () => {
    const etranger = { version: "1.0.0", resolved: "vendor/evil", link: true };
    const v = verrou({ "node_modules/hyparquet": entree("1.34.2"), "node_modules/next": entree("16.5.2") });
    const sur = bonne();
    const pareil = {
      avant: { ...v, packages: { ...v.packages, "vendor/evil": etranger } } as Verrou,
      apres: { ...sur, packages: { ...sur.packages, "vendor/evil": etranger } } as Verrou,
    };
    expect(
      examinerMiseAJour({
        fichiers: FICHIERS,
        manifeste: { avant: manifeste({ hyparquet: "1.34.2" }), apres: manifeste({ hyparquet: "1.35.0" }) },
        verrou: pareil,
      }),
    ).toMatchObject({ ok: true });
    const change = {
      ...pareil,
      apres: {
        ...pareil.apres,
        packages: { ...pareil.apres.packages, "vendor/evil": { ...etranger, version: "1.0.1" } },
      } as Verrou,
    };
    expect(
      examinerMiseAJour({
        fichiers: FICHIERS,
        manifeste: { avant: manifeste({ hyparquet: "1.34.2" }), apres: manifeste({ hyparquet: "1.35.0" }) },
        verrou: change,
      }),
    ).toMatchObject({ ok: false, raison: "une entrée du verrou n'est pas un paquet de node_modules" });
  });

  it("tells a removed entry from a changed one: a removal is a line of its own, with no archive to fetch", () => {
    expect(refuse(sans("node_modules/next"))).toMatchObject({ ok: true });
    expect(changementsDuVerrou(avant, sans("node_modules/next")).find((l) => l.nom === "next")).toMatchObject({
      supprime: true,
      apres: null,
      anomalie: null,
    });
    // A package of the collection that goes away is still a change of the collection.
    const b = verrou({ "node_modules/hyparquet": entree("1.35.0"), "node_modules/next": entree("16.5.2") });
    const avecDns = { ...b, packages: { ...b.packages, "node_modules/dns-packet": entree("5.6.1") } } as Verrou;
    const lignes = changementsDuVerrou(avecDns, b);
    expect(lignes.find((l) => l.nom === "dns-packet")).toMatchObject({ supprime: true, ajoute: false, apres: null });
    expect(
      examinerMiseAJour({
        fichiers: FICHIERS,
        manifeste: { avant: manifeste({ hyparquet: "1.34.2" }), apres: manifeste({ hyparquet: "1.35.0" }) },
        verrou: { avant: avecDns, apres: b },
      }),
    ).toMatchObject({ ok: true, collecte: true });
    expect(changementsDuVerrou(avant, bonne()).find((l) => l.nom === "hyparquet")).toMatchObject({
      supprime: false,
      ajoute: false,
      anomalie: null,
    });
  });

  it("sees a change of any field of an entry, not of its version alone", () => {
    const sain = {
      version: "1.34.2",
      resolved: "https://registry.npmjs.org/a/-/a-1.34.2.tgz",
      integrity: "sha512-abc",
    };
    expect(changementsDuVerrou(verrou({ "node_modules/a": sain }), verrou({ "node_modules/a": { ...sain } }))).toEqual(
      [],
    );
    // Same version, but another archive, a link, a bundle flag, an install script, another hash: each is refused.
    for (const [champ, valeur] of [
      ["resolved", "https://registry.npmjs.org/a/-/a-9.9.9.tgz"],
      ["link", true],
      ["inBundle", true],
      ["hasInstallScript", true],
      ["integrity", "sha512-autre"],
      ["engines", { node: ">=99" }],
    ] as const) {
      const lignes = changementsDuVerrou(
        verrou({ "node_modules/a": sain }),
        verrou({ "node_modules/a": { ...sain, [champ]: valeur } }),
      );
      expect(lignes, champ).toHaveLength(1);
      expect(refuseSurEntree("node_modules/a", sain, { ...sain, [champ]: valeur }), champ).toMatchObject({
        ok: false,
        raison: "un paquet change sans changer de version",
      });
    }
    // Where the package is needed (dev, optional, peer) may move without its version moving.
    expect(refuseSurEntree("node_modules/a", { ...sain, dev: true }, sain)).toMatchObject({ ok: true });
    expect(refuseSurEntree("node_modules/a", sain, { ...sain, peer: true })).toMatchObject({ ok: true });
  });

  it("refuses a package that enters another's archive, as a new copy or as an entry that was not bundled", () => {
    // A bundled copy has no address and no hash to pin it: it never enters, whatever its shape and its version.
    const copie = "node_modules/next/node_modules/hyparquet";
    const entre = "un paquet entre dans l'archive d'un autre paquet";
    expect(refuse(avecEntree(copie, bundle))).toMatchObject({ ok: false, raison: entre });
    expect(refuse(avecEntree(copie, { ...bundle, hasInstallScript: true }))).toMatchObject({
      ok: false,
      raison: entre,
    });
    for (const extra of [
      { resolved: "https://registry.npmjs.org/hyparquet/-/hyparquet-1.0.0.tgz" },
      { integrity: "sha512-x" },
      { resolved: "https://exemple.invalid/hyparquet.tgz" },
    ]) {
      expect(refuse(avecEntree(copie, { ...bundle, ...extra })).ok).toBe(false);
    }
    expect(refuse(avecEntree(copie, { ...bundle, inBundle: "oui" })).ok).toBe(false);
    // An entry that held a package of the registry and now says it is carried inside another archive: refused too, at
    // another version (the line says why).
    const registre = { ...entree("1.34.2"), resolved: adresseDeLArchive("hyparquet", "1.34.2") };
    const emboite = { version: "1.35.0", inBundle: true };
    expect(refuseSurEntree("node_modules/hyparquet/node_modules/next", registre, emboite)).toMatchObject({
      ok: false,
      raison: entre,
    });
    expect(changementsDuVerrou(avant, avecEntree(copie, bundle)).find((l) => l.ajoute)?.anomalie).toBe(entre);
    // One that already was carried inside an archive may follow it by a patch or a minor step, still with no address.
    expect(refuseSurEntree(copie, bundle, { version: "1.35.0", inBundle: true })).toMatchObject({ ok: true });
    expect(refuseSurEntree(copie, bundle, { version: "1.35.0", inBundle: true, resolved: "x" })).toMatchObject({
      ok: false,
      raison: "un paquet embarqué porte une adresse",
    });
    expect(refuseSurEntree(copie, bundle, { version: "9.0.0", inBundle: true })).toMatchObject({
      ok: false,
      raison: RAISON_MAJEURE,
    });
  });

  it("refuses a package of a name that the lock file did not hold, even a plain one from npm's registry", () => {
    // A patch that brings a dependency of its own is how a trapped package enters: the whole update is refused.
    const nouveau = refuse(
      verrou({
        "node_modules/hyparquet": entree("1.35.0"),
        "node_modules/next": entree("16.5.2"),
        "node_modules/nouveau": entree("1.0.0"),
      }),
    );
    expect(nouveau).toMatchObject({ ok: false, raison: "un paquet de plus entre dans le verrou" });
    const emboite = refuse(
      verrou({
        "node_modules/hyparquet": entree("1.35.0"),
        "node_modules/next": entree("16.5.2"),
        "node_modules/next/node_modules/nouveau": entree("1.0.0"),
      }),
    );
    expect(emboite).toMatchObject({ ok: false, raison: "un paquet de plus entre dans le verrou" });
    // An alias is never taken, whatever real name it says.
    const alias = (nom: string) =>
      refuse(
        avecEntree("node_modules/inoffensif", {
          ...entree("1.0.0"),
          name: nom,
          resolved: `https://registry.npmjs.org/${nom}/-/${nom}-1.0.0.tgz`,
        }),
      );
    expect(alias("next")).toMatchObject({
      ok: false,
      raison: "le nom réel d'une entrée du verrou n'est pas celui de sa place",
    });
    expect(alias("inconnu")).toMatchObject({
      ok: false,
      raison: "le nom réel d'une entrée du verrou n'est pas celui de sa place",
    });
    // Another copy of a package that the lock file held, at another place (a layout that moved), is plain.
    const copie = refuse(
      verrou({
        "node_modules/hyparquet": entree("1.35.0"),
        "node_modules/next": entree("16.5.2"),
        "node_modules/hyparquet/node_modules/next": entree("16.5.2"),
      }),
    );
    expect(copie).toMatchObject({ ok: true });
    // A package that moves (its old key goes, a new one comes) keeps its name: not a new package.
    const avantDeplace = verrou({
      "node_modules/hyparquet": entree("1.34.2"),
      "node_modules/a/node_modules/enfant": entree("2.0.0"),
    });
    const apresDeplace = verrou({
      "node_modules/hyparquet": entree("1.35.0"),
      "node_modules/enfant": entree("2.0.0"),
    });
    expect(refuse(apresDeplace, { verrouAvant: avantDeplace })).toMatchObject({ ok: true });
    // The lines say which entry is new, and why it is refused.
    expect(
      changementsDuVerrou(
        avant,
        verrou({ "node_modules/hyparquet": entree("1.34.2"), "node_modules/nouveau": entree("1.0.0") }),
      )
        .filter((l) => l.ajoute)
        .map((l) => [l.nom, l.anomalie]),
    ).toEqual([["nouveau", "un paquet de plus entre dans le verrou"]]);
  });

  it("never ties a key to another package than the one it held: its real name must not change under it", () => {
    const sain = entree("1.0.0");
    const avantAvec = (extra: Record<string, unknown>) =>
      verrou({
        "node_modules/hyparquet": entree("1.34.2"),
        "node_modules/next": entree("16.5.2"),
        "node_modules/foo": { ...sain, ...extra },
      });
    const apresAvec = (extra: Record<string, unknown>, version = "1.0.1") =>
      verrou({
        "node_modules/hyparquet": entree("1.35.0"),
        "node_modules/next": entree("16.5.2"),
        "node_modules/foo": { ...entree(version), ...extra },
      });
    const sansNom = (nom: string) => ({
      resolved: adresseDeLArchive(nom, "1.0.1"),
    });
    const verrouAvant = avantAvec({});
    // (a) The key « foo » held foo and now says bar, whose archive it fetches: the archive is plain, the package is not.
    for (const nom of ["dns-packet", "next", "bar", "@s/p"]) {
      const lu = refuse(apresAvec({ name: nom, ...sansNom(nom) }), { verrouAvant });
      expect(lu, nom).toMatchObject({ ok: false, raison: "une entrée du verrou change de paquet sous la même clé" });
    }
    // The other way round: an alias that loses its name (the key then names another package than it held).
    const aliasAvant = avantAvec({ name: "dns-packet", resolved: adresseDeLArchive("dns-packet", "1.0.0") });
    expect(refuse(apresAvec({}), { verrouAvant: aliasAvant })).toMatchObject({
      ok: false,
      raison: "une entrée du verrou change de paquet sous la même clé",
    });
    // The key's own name written out loud is no change of package.
    expect(refuse(apresAvec({ name: "foo", ...sansNom("foo") }), { verrouAvant })).toMatchObject({ ok: true });
    // Same version, and so no step at all: a name that changes is refused first, never read as a flag.
    expect(
      refuseSurEntree(
        "node_modules/a",
        { ...entree("1.0.0"), resolved: adresseDeLArchive("a", "1.0.0") },
        {
          ...entree("1.0.0"),
          name: "b",
          resolved: adresseDeLArchive("b", "1.0.0"),
        },
      ),
    ).toMatchObject({ ok: false, raison: "une entrée du verrou change de paquet sous la même clé" });
    // The lines say it too.
    const lignes = changementsDuVerrou(verrouAvant, apresAvec({ name: "bar", ...sansNom("bar") }));
    expect(lignes.find((l) => l.cle === "node_modules/foo")?.anomalie).toBe(
      "une entrée du verrou change de paquet sous la même clé",
    );
  });

  it("refuses an entry whose real name is not the one of its place, wherever it is and whether it is new or not", () => {
    // (d) A key says the package that sits there: « name » may only repeat it.
    const nouvelle = (cle: string, nom: string) =>
      refuse(avecEntree(cle, { ...entree("1.0.0"), name: nom, resolved: adresseDeLArchive(nom, "1.0.0") }));
    for (const [cle, nom] of [
      ["node_modules/leurre", "next"],
      ["node_modules/next/node_modules/hyparquet", "next"],
      ["node_modules/next/node_modules/hyparquet", "@s/hyparquet"],
      ["node_modules/@s/p", "p"],
      ["node_modules/p", "@s/p"],
    ] as const) {
      expect(nouvelle(cle, nom), `${cle} → ${nom}`).toMatchObject({
        ok: false,
        raison: "le nom réel d'une entrée du verrou n'est pas celui de sa place",
      });
    }
    // Changed under a key that was already there, with the name unchanged but wrong for its place.
    const aliasSeul = (version: string) => ({
      ...entree(version),
      name: "next",
      resolved: adresseDeLArchive("next", version),
    });
    expect(refuseSurEntree("node_modules/leurre", aliasSeul("16.5.1"), aliasSeul("16.5.2"))).toMatchObject({
      ok: false,
      raison: "le nom réel d'une entrée du verrou n'est pas celui de sa place",
    });
  });

  it("takes the archive of an entry only at the address that npm's registry gives its name and its version", () => {
    // (b) « foo » at 1.0.1 fetches the archive of 1.0.0, or of another package, or one that only looks like it.
    const avantFoo = verrou({
      "node_modules/hyparquet": entree("1.34.2"),
      "node_modules/next": entree("16.5.2"),
      "node_modules/foo": entree("1.0.0"),
    });
    const apresFoo = (resolved: string, version = "1.0.1") =>
      refuse(
        verrou({
          "node_modules/hyparquet": entree("1.35.0"),
          "node_modules/next": entree("16.5.2"),
          "node_modules/foo": { ...entree(version), resolved },
        }),
        { verrouAvant: avantFoo },
      );
    expect(apresFoo("https://registry.npmjs.org/foo/-/foo-1.0.1.tgz")).toMatchObject({ ok: true });
    for (const resolved of [
      "https://registry.npmjs.org/foo/-/foo-1.0.0.tgz", // the old version
      "https://registry.npmjs.org/foo/-/foo-1.0.2.tgz", // a later one
      "https://registry.npmjs.org/foo/-/foo-1.0.1-beta.tgz", // not the version of the entry
      "https://registry.npmjs.org/foo/-/bar-1.0.1.tgz", // another file name under the same name
      "https://registry.npmjs.org/foo/-/foo-1.0.1.tgz.tgz",
      "https://registry.npmjs.org/foo/-/Foo-1.0.1.tgz",
    ]) {
      expect(apresFoo(resolved), resolved).toMatchObject({
        ok: false,
        raison: "l'archive d'un paquet n'est pas celle de son nom et de sa version",
      });
    }
    // Another package's archive, a path that climbs, a query, a fragment, a host that only starts like the registry.
    for (const resolved of [
      "https://registry.npmjs.org/bar/-/bar-1.0.1.tgz",
      "https://registry.npmjs.org/foo/-/../bar-1.0.1.tgz",
      "https://registry.npmjs.org/foo/-/foo-1.0.1.tgz?x=1",
      "https://registry.npmjs.org/foo/-/foo-1.0.1.tgz#x",
      "https://registry.npmjs.org.exemple.invalid/foo/-/foo-1.0.1.tgz",
      "http://registry.npmjs.org/foo/-/foo-1.0.1.tgz",
    ]) {
      expect(apresFoo(resolved).ok, resolved).toBe(false);
    }
    // A version that is not the entry's own, whatever the archive says of it.
    expect(apresFoo("https://registry.npmjs.org/foo/-/foo-1.0.1.tgz", "1.0.2").ok).toBe(false);
    // A scoped package: « @s/p » is fetched as « .../@s/p/-/p-<version>.tgz », and nothing else.
    expect(adresseDeLArchive("@s/p", "1.2.3")).toBe("https://registry.npmjs.org/@s/p/-/p-1.2.3.tgz");
    expect(adresseDeLArchive("p", "1.2.3")).toBe("https://registry.npmjs.org/p/-/p-1.2.3.tgz");
    const scope = (resolved: string) => {
      const avantScope = verrou({ "node_modules/hyparquet": entree("1.34.2"), "node_modules/@s/p": entree("1.0.0") });
      const apresScope = verrou({ "node_modules/hyparquet": entree("1.35.0"), "node_modules/@s/p": entree("1.0.1") });
      return refuse(
        { ...apresScope, packages: { ...apresScope.packages, "node_modules/@s/p": { ...entree("1.0.1"), resolved } } },
        { verrouAvant: avantScope },
      );
    };
    expect(scope("https://registry.npmjs.org/@s/p/-/p-1.0.1.tgz")).toMatchObject({ ok: true });
    expect(scope("https://registry.npmjs.org/@s/p/-/@s/p-1.0.1.tgz").ok).toBe(false);
    expect(scope("https://registry.npmjs.org/@s/p/-/p-1.0.0.tgz")).toMatchObject({
      ok: false,
      raison: "l'archive d'un paquet n'est pas celle de son nom et de sa version",
    });
    expect(scope("https://registry.npmjs.org/p/-/p-1.0.1.tgz")).toMatchObject({ ok: false });
    // The lock file of this very repository is written that way, entry after entry (no real update is judged on less).
    const reel = JSON.parse(readFileSync("package-lock.json", "utf8")) as Verrou;
    for (const [cle, e] of Object.entries(reel.packages ?? {})) {
      if (cle === "" || e === null || e.inBundle === true) continue;
      const nom = cle.slice(cle.lastIndexOf("node_modules/") + "node_modules/".length);
      expect(e.resolved, cle).toBe(adresseDeLArchive(nom, String(e.version)));
    }
  });

  it("judges a new copy of a package that the lock file held against the versions that it had, and its name against the names", () => {
    // (c) A layout that moves brings a copy at a version that was there, or one step forward, and nothing else.
    const copie = (
      version: string,
      extra: Record<string, unknown> = {},
      cle = "node_modules/next/node_modules/hyparquet",
    ) =>
      refuse(
        avecEntree(cle, {
          ...entree(version),
          resolved: adresseDeLArchive(cle.slice(cle.lastIndexOf("node_modules/") + 13), version),
          ...extra,
        }),
      );
    // The lock file held hyparquet at 1.34.2 (it goes to 1.35.0 in this update).
    expect(copie("1.34.2")).toMatchObject({ ok: true }); // a version that was there
    expect(copie("1.35.0")).toMatchObject({ ok: true }); // a minor step from it
    expect(copie("1.34.9")).toMatchObject({ ok: true }); // a patch step from it
    // A major jump, from every version that it had: refused as the major version that it is.
    expect(copie("2.0.0")).toMatchObject({ ok: false, raison: RAISON_MAJEURE, genre: "majeure" });
    expect(copie("9.9.9")).toMatchObject({ ok: false, raison: RAISON_MAJEURE, genre: "majeure" });
    // Backwards, or not a plain version: refused.
    for (const version of ["1.0.0", "1.34.1", "0.1.0", "1.35.0-rc.1", "latest"]) {
      expect(copie(version), version).toMatchObject({
        ok: false,
        raison: "une version qui n'est pas une version simple",
      });
    }
    // A package of a name that it did not hold, nested or not, at any version, is refused by its name.
    expect(copie("1.0.0", {}, "node_modules/next/node_modules/nouveau")).toMatchObject({
      ok: false,
      raison: "un paquet de plus entre dans le verrou",
    });
    // The versions of the other copies count: another copy at 2.0.0 is there before, so a new one at 2.0.1 is a patch.
    const avecDeux = verrou({
      "node_modules/hyparquet": entree("1.34.2"),
      "node_modules/next": entree("16.5.2"),
      "node_modules/next/node_modules/hyparquet": entree("2.0.0"),
    });
    const apresDeux = (version: string) => {
      const base = verrou({
        "node_modules/hyparquet": entree("1.35.0"),
        "node_modules/next": entree("16.5.2"),
        "node_modules/next/node_modules/hyparquet": entree("2.0.0"),
      });
      return {
        ...base,
        packages: {
          ...base.packages,
          "node_modules/react/node_modules/hyparquet": {
            ...entree(version),
            resolved: adresseDeLArchive("hyparquet", version),
          },
        },
      } as Verrou;
    };
    expect(refuse(apresDeux("2.0.1"), { verrouAvant: avecDeux })).toMatchObject({ ok: true });
    expect(refuse(apresDeux("3.0.0"), { verrouAvant: avecDeux }).ok).toBe(false);
    // The line says why.
    expect(
      changementsDuVerrou(
        avant,
        avecEntree("node_modules/next/node_modules/hyparquet", {
          ...entree("2.0.0"),
          resolved: adresseDeLArchive("hyparquet", "2.0.0"),
        }),
      ).find((l) => l.ajoute)?.anomalie,
    ).toBe(RAISON_MAJEURE);
  });

  it("adds nothing to what a changed version needs and runs: no dependency name, no command name, the same carried packages", () => {
    const lien = "un paquet ajoute une dépendance ou une commande, ou change les paquets qu'il embarque";
    const hy = (version: string, extra: Record<string, unknown> = {}) => ({
      version,
      resolved: adresseDeLArchive("hyparquet", version),
      integrity: `sha512-${version}`,
      ...extra,
    });
    const pas = (avantExtra: Record<string, unknown>, apresExtra: Record<string, unknown>) =>
      refuseSurEntree("node_modules/hyparquet", hy("1.34.2", avantExtra), hy("1.35.0", apresExtra));
    // The ranges may move, and the names stay: a plain update.
    expect(pas({}, {})).toMatchObject({ ok: true });
    expect(pas({ dependencies: { a: "^1.0.0" } }, { dependencies: { a: "^1.1.0" } })).toMatchObject({ ok: true });
    expect(
      pas(
        { dependencies: { a: "1.0.0" }, optionalDependencies: { b: "~2.0.0" }, peerDependencies: { c: ">=1 <3" } },
        { dependencies: { a: "1.0.1" }, optionalDependencies: { b: "~2.1.0" }, peerDependencies: { c: "^17 || ^18" } },
      ),
    ).toMatchObject({ ok: true });
    expect(pas({ bin: { h: "bin/h.js" } }, { bin: { h: "bin/h.js" } })).toMatchObject({ ok: true });
    // A name that goes away is no harm: a version may drop dependencies, in each of the three lists.
    for (const [avantExtra, apresExtra] of [
      [{ dependencies: { a: "^1.0.0" } }, {}],
      [{ dependencies: { a: "^1.0.0", b: "^1.0.0" } }, { dependencies: { a: "^1.0.1" } }],
      [{ optionalDependencies: { a: "^1.0.0" } }, {}],
      [{ peerDependencies: { a: "^1.0.0" } }, {}],
      [{ dependencies: { a: "^1.0.0" }, peerDependencies: { c: "^1.0.0" } }, { peerDependencies: { c: "^1.0.0" } }],
    ] as const) {
      expect(pas({ ...avantExtra }, { ...apresExtra }), JSON.stringify([avantExtra, apresExtra])).toMatchObject({
        ok: true,
      });
    }
    // A command that goes away, a path of a command that moves, a list of carried packages in another order: plain too.
    for (const [avantExtra, apresExtra] of [
      [{ bin: { h: "bin/h.js" } }, {}],
      [{ bin: { h: "bin/h.js" } }, { bin: { h: "bin/autre.js" } }],
      [{ bin: { h: "bin/h.js", g: "bin/g.js" } }, { bin: { g: "bin/g.js" } }],
      [{ bundleDependencies: ["a", "b"] }, { bundleDependencies: ["b", "a"] }],
      [{ bundleDependencies: true }, { bundleDependencies: true }],
    ] as const) {
      expect(pas({ ...avantExtra }, { ...apresExtra }), JSON.stringify([avantExtra, apresExtra])).toMatchObject({
        ok: true,
      });
    }
    // A name that is added or replaced, or that moves from one list to another: refused.
    for (const [avantExtra, apresExtra] of [
      [{}, { dependencies: { a: "^1.0.0" } }],
      [{ dependencies: { a: "^1.0.0" } }, { dependencies: { a: "^1.0.0", b: "^1.0.0" } }],
      [{ dependencies: { a: "^1.0.0" } }, { dependencies: { b: "^1.0.0" } }],
      [{ dependencies: { a: "^1.0.0" } }, { optionalDependencies: { a: "^1.0.0" } }],
      [{ optionalDependencies: { a: "^1.0.0" } }, { dependencies: { a: "^1.0.0" } }],
      [{}, { optionalDependencies: { a: "^1.0.0" } }],
      [{}, { peerDependencies: { a: "^1.0.0" } }],
      [{ peerDependencies: { a: "^1.0.0" } }, { peerDependencies: { a: "^1.0.0", b: "^1.0.0" } }],
    ] as const) {
      expect(pas({ ...avantExtra }, { ...apresExtra }), JSON.stringify([avantExtra, apresExtra])).toMatchObject({
        ok: false,
        raison: lien,
      });
    }
    // A command name that is added, and the packages that it carries inside its archive that change.
    for (const [avantExtra, apresExtra] of [
      [{}, { bin: { h: "bin/h.js" } }],
      [{ bin: { h: "bin/h.js" } }, { bin: { h: "bin/h.js", plus: "bin/plus.js" } }],
      [{ bin: { h: "bin/h.js" } }, { bin: { autre: "bin/h.js" } }],
      [{ bin: { h: "bin/h.js" } }, { bin: "bin/h.js" }],
      [{ bin: "bin/h.js" }, { bin: "bin/autre.js" }],
      [{}, { bundleDependencies: ["a"] }],
      [{}, { bundleDependencies: true }],
      [{ bundleDependencies: ["a"] }, {}],
      [{ bundleDependencies: ["a"] }, { bundleDependencies: ["a", "b"] }],
      [{ bundleDependencies: ["a", "b"] }, { bundleDependencies: ["a"] }],
    ] as const) {
      expect(pas({ ...avantExtra }, { ...apresExtra }), JSON.stringify([avantExtra, apresExtra])).toMatchObject({
        ok: false,
        raison: lien,
      });
    }
    // Every range that a changed version writes is a plain one of the registry, in each of the three lists.
    const pasPlats = [
      "git+https://exemple.invalid/a.git",
      "git://exemple.invalid/a.git#1.0.0",
      "github:exemple/a",
      "exemple/a",
      "http://exemple.invalid/a.tgz",
      "https://exemple.invalid/a.tgz",
      "file:../a",
      "link:../a",
      "../a",
      "/tmp/a",
      "npm:b@1.0.0",
      "workspace:*",
      "latest",
      "",
      "v1.0.0",
      "1.0.0 || file:x",
      "^1.0.0 ; x",
      "1.0.0\n",
      "^01.0.0",
      "1.0.0-",
      `^1.${"0".repeat(200)}`,
    ];
    for (const champ of ["dependencies", "optionalDependencies", "peerDependencies"]) {
      for (const valeur of pasPlats) {
        expect(pas({ [champ]: { a: "^1.0.0" } }, { [champ]: { a: valeur } }), `${champ}: ${valeur}`).toMatchObject({
          ok: false,
          raison: "une dépendance d'un paquet n'est pas une version du registre",
        });
      }
    }
    // A list that is not a plain object of texts is refused as a shape, never skipped.
    for (const forme of [["a"], "a", 3, { a: 1 }, { a: { b: "1.0.0" } }, { a: null }]) {
      expect(pas({}, { dependencies: forme }), JSON.stringify(forme)).toMatchObject({
        ok: false,
        raison: "les dépendances d'un paquet n'ont pas la forme attendue",
      });
    }
    // The grammar itself.
    for (const plat of [
      "1.2.3",
      "^1.2.3",
      "~1.2",
      "~1",
      ">=1 <3",
      ">= 1.2.3",
      "<=2",
      "=1.2.3",
      "^17 || ^18",
      "^17.0.0 || ^18.0.0 || ^19.0.0",
      "1.x",
      "1.2.x",
      "x",
      "*",
      "1.0.0 - 2.0.0",
      "^1.0.0-beta.1",
      ">=1.0.0 <2.0.0-0 || >=3.0.0",
      "1.2.3+build.5",
      "0.0.0",
    ]) {
      expect(estUnIntervalleSimple(plat), plat).toBe(true);
    }
    for (const autre of [...pasPlats, 42, null, undefined, ["1.0.0"], {}, " 1.0.0", "1.0.0 ", "1.0.0  - 2.0.0"]) {
      expect(estUnIntervalleSimple(autre), String(autre)).toBe(false);
    }
    // A new copy of a package that the lock file held brings nothing that one did not have (it may bring less).
    const avecDeps = (extra: Record<string, unknown>) =>
      verrou({
        "node_modules/a": entree("1.0.0"),
        "node_modules/hyparquet": entree("1.34.2", { dependencies: { a: "^1.0.0" } }),
        "node_modules/next": entree("16.5.2"),
        ...Object.fromEntries(Object.entries(extra).map(([cle, valeur]) => [cle, valeur as ReturnType<typeof entree>])),
      });
    const apresAvecDeps = (copie: Record<string, unknown>) =>
      verrou({
        "node_modules/a": entree("1.0.0"),
        "node_modules/hyparquet": entree("1.35.0", { dependencies: { a: "^1.0.0" } }),
        "node_modules/next": entree("16.5.2"),
        "node_modules/next/node_modules/hyparquet": entree(String(copie.version ?? "1.34.2"), copie),
      });
    const copieAvec = (copie: Record<string, unknown>) => refuse(apresAvecDeps(copie), { verrouAvant: avecDeps({}) });
    expect(copieAvec({ dependencies: { a: "^1.0.0" } })).toMatchObject({ ok: true });
    expect(copieAvec({ dependencies: { a: "^1.0.0" }, version: "1.35.0" })).toMatchObject({ ok: true });
    expect(copieAvec({})).toMatchObject({ ok: true }); // a copy that drops the dependency
    for (const copie of [
      { dependencies: { a: "^1.0.0", b: "^1.0.0" } },
      { dependencies: { b: "^1.0.0" } },
      { optionalDependencies: { a: "^1.0.0" } },
      { dependencies: { a: "^1.0.0" }, bin: { h: "bin/h.js" } },
      { dependencies: { a: "^1.0.0" }, bundleDependencies: ["a"] },
    ]) {
      expect(copieAvec(copie), JSON.stringify(copie)).toMatchObject({ ok: false, raison: lien });
    }
    expect(copieAvec({ dependencies: { a: "git+https://exemple.invalid/a.git" } })).toMatchObject({
      ok: false,
      raison: "une dépendance d'un paquet n'est pas une version du registre",
    });
    // The line says why.
    expect(
      changementsDuVerrou(avecDeps({}), apresAvecDeps({ dependencies: { b: "^1.0.0" } })).find((l) => l.ajoute)
        ?.anomalie,
    ).toBe(lien);
    // The real example of a package that drops a dependency: @swc/helpers 0.5.23 to 0.5.24 no longer needs tslib.
    const swc = (version: string, extra: Record<string, unknown>) => ({
      version,
      resolved: adresseDeLArchive("@swc/helpers", version),
      integrity: `sha512-${version}`,
      ...extra,
    });
    const avecSwc = (version: string, extra: Record<string, unknown>) =>
      verrou({
        "node_modules/@swc/helpers": swc(version, extra),
        "node_modules/tslib": entree("2.8.1"),
        "node_modules/next": entree("16.5.2"),
      });
    const swcAvant = avecSwc("0.5.23", { dependencies: { tslib: "^2.8.0" } });
    expect(refuse(avecSwc("0.5.24", {}), { verrouAvant: swcAvant })).toMatchObject({ ok: true, genre: "corrective" });
    expect(refuse(avecSwc("0.5.24", { dependencies: { tslib: "^2.8.1" } }), { verrouAvant: swcAvant })).toMatchObject({
      ok: true,
    });
    // The same update that adds a name stays refused, and so does one that swaps tslib for another package.
    for (const dependencies of [{ tslib: "^2.8.0", nouveau: "^1.0.0" }, { nouveau: "^1.0.0" }]) {
      expect(
        refuse(avecSwc("0.5.24", { dependencies }), { verrouAvant: swcAvant }),
        JSON.stringify(dependencies),
      ).toMatchObject({ ok: false, raison: lien });
    }
    // The real example of a peer dependency that is an alias: typescript-estree writes « @typescript/native » as an alias of
    // typescript, and the text of that range moves with the releases of TypeScript (never its place, never its form).
    const natif = "npm:typescript@>=7.1.0-dev.20261009.1 || >=7.1.0-beta <7.1.0-dev";
    const estree = (version: string, peers: Record<string, string>) => ({
      version,
      resolved: adresseDeLArchive("@typescript-eslint/typescript-estree", version),
      integrity: `sha512-${version}`,
      peerDependencies: peers,
    });
    const avecEstree = (version: string, peers: Record<string, string>) =>
      verrou({
        "node_modules/@typescript-eslint/typescript-estree": estree(version, peers),
        "node_modules/typescript": entree("6.0.3"),
        "node_modules/next": entree("16.5.2"),
      });
    const estreeAvant = avecEstree("8.50.0", { "@typescript/native": natif, typescript: ">=4.8.4 <6.1.0" });
    const estreeApres = (peers: Record<string, string>) =>
      refuse(avecEstree("8.50.1", peers), { verrouAvant: estreeAvant });
    const typescript = ">=4.8.4 <6.1.0";
    // The same text, and a text that moved with TypeScript 7.1: plain.
    expect(estreeApres({ "@typescript/native": natif, typescript })).toMatchObject({ ok: true });
    expect(
      estreeApres({
        "@typescript/native": "npm:typescript@>=7.2.0-dev.20270105.1 || >=7.2.0-beta <7.2.0-dev",
        typescript,
      }),
    ).toMatchObject({ ok: true });
    expect(estreeApres({ "@typescript/native": "npm:typescript@^7.2.0", typescript })).toMatchObject({ ok: true });
    // Refused: a target that the lock file does not hold, one that the place did not alias before (though the lock file holds
    // it), one that is not a plain range, an address of any kind, and a place that the package did not write before
    // (another name, another list).
    for (const [nom, peers] of [
      [
        "a package that the lock file holds but that the place did not alias",
        { "@typescript/native": "npm:next@^16.5.0", typescript },
      ],
      ["a name that the lock file does not hold", { "@typescript/native": "npm:inconnu@^1.0.0", typescript }],
      ["an alias with no range", { "@typescript/native": "npm:typescript@", typescript }],
      ["an alias with no name", { "@typescript/native": "npm:@^1.0.0", typescript }],
      [
        "an alias of an address",
        { "@typescript/native": "npm:typescript@git+https://exemple.invalid/t.git", typescript },
      ],
      ["an alias of a file", { "@typescript/native": "npm:typescript@file:../t", typescript }],
      ["an alias of a tag", { "@typescript/native": "npm:typescript@latest", typescript }],
      ["an alias that goes elsewhere", { "@typescript/native": `${natif}\nnpm:inconnu@1`, typescript }],
      ["a git address", { "@typescript/native": "git+https://exemple.invalid/t.git", typescript }],
      ["a github address", { "@typescript/native": "github:exemple/t", typescript }],
      ["an http address", { "@typescript/native": "http://exemple.invalid/t.tgz", typescript }],
      ["an https address", { "@typescript/native": "https://exemple.invalid/t.tgz", typescript }],
      ["a file", { "@typescript/native": "file:../t", typescript }],
      ["a link", { "@typescript/native": "link:../t", typescript }],
      ["a workspace", { "@typescript/native": "workspace:*", typescript }],
      ["a tag", { "@typescript/native": "latest", typescript }],
      ["an alias in another name", { "@typescript/autre": natif, typescript }],
      ["an alias in the place of a plain range", { "@typescript/native": natif, typescript: natif }],
    ] as const) {
      expect(estreeApres({ ...peers }), nom).toMatchObject({
        ok: false,
        raison: "une dépendance d'un paquet n'est pas une version du registre",
      });
    }
    // The same alias in another list, or in a package that wrote none, is a place that is new.
    const dansUneAutreListe = (champ: string) =>
      refuse(
        verrou({
          "node_modules/@typescript-eslint/typescript-estree": {
            ...estree("8.50.1", { typescript }),
            [champ]: { "@typescript/native": natif },
          },
          "node_modules/typescript": entree("6.0.3"),
          "node_modules/next": entree("16.5.2"),
        }),
        { verrouAvant: estreeAvant },
      );
    for (const champ of ["dependencies", "optionalDependencies"]) {
      expect(dansUneAutreListe(champ), champ).toMatchObject({
        ok: false,
        raison: "une dépendance d'un paquet n'est pas une version du registre",
      });
    }
    const alias = { peerDependencies: { natif: "npm:next@^16.0.0" } };
    const horsDuRegistre = "une dépendance d'un paquet n'est pas une version du registre";
    expect(pas(alias, alias)).toMatchObject({ ok: true });
    expect(pas(alias, { peerDependencies: { natif: "npm:inconnu@^1.0.0" } })).toMatchObject({
      ok: false,
      raison: horsDuRegistre,
    });
    expect(pas({}, alias)).toMatchObject({ ok: false, raison: horsDuRegistre });
    // The place keeps its own targets: another package that the lock file holds is refused, and so is any alias in a place
    // whose old range was an address (it has no target to keep).
    expect(pas(alias, { peerDependencies: { natif: "npm:hyparquet@^1.0.0" } })).toMatchObject({
      ok: false,
      raison: horsDuRegistre,
    });
    const adresse = { peerDependencies: { natif: "github:exemple/natif" } };
    expect(pas(adresse, adresse)).toMatchObject({ ok: false, raison: horsDuRegistre });
    expect(pas(adresse, alias)).toMatchObject({ ok: false, raison: horsDuRegistre });
    // The lock file of this very repository holds plain ranges, but for a handful of peer dependencies that are aliases.
    const reel = JSON.parse(readFileSync("package-lock.json", "utf8")) as Verrou;
    const horsRegle: string[] = [];
    for (const [cle, e] of Object.entries(reel.packages ?? {})) {
      for (const champ of ["dependencies", "optionalDependencies", "peerDependencies"]) {
        const liste = (e as Record<string, unknown> | null)?.[champ];
        if (liste === undefined) continue;
        for (const [nom, plage] of Object.entries(liste as Record<string, string>)) {
          if (!estUnIntervalleSimple(plage)) horsRegle.push(`${cle} → ${champ}: ${nom} ${plage}`);
        }
      }
    }
    expect(horsRegle.length, horsRegle.join("\n")).toBeLessThanOrEqual(5);
  });

  it("reads an install script and the flags as npm does, refuses a field that no entry of the lock file carries", () => {
    const hy = (version: string, extra: Record<string, unknown> = {}) => ({
      version,
      resolved: adresseDeLArchive("hyparquet", version),
      integrity: `sha512-${version}`,
      ...extra,
    });
    const pas = (avantExtra: Record<string, unknown>, apresExtra: Record<string, unknown>) =>
      refuseSurEntree("node_modules/hyparquet", hy("1.34.2", avantExtra), hy("1.35.0", apresExtra));
    const forme = "une entrée du verrou n'a pas la forme attendue";
    // (a) npm reads « hasInstallScript » as true or false: any other value is refused, never read as no script.
    expect(pas({}, { hasInstallScript: true })).toMatchObject({
      ok: false,
      raison: "un paquet nouveau a un script d'installation",
    });
    for (const valeur of [1, "true", "false", "", "0", {}, [], [true], null, 0, -1]) {
      expect(pas({}, { hasInstallScript: valeur }), JSON.stringify(valeur)).toMatchObject({ ok: false, raison: forme });
      expect(pas({ hasInstallScript: valeur }, { hasInstallScript: true }), JSON.stringify(valeur)).toMatchObject({
        ok: false,
        raison: forme,
      });
    }
    expect(pas({}, { hasInstallScript: false })).toMatchObject({ ok: true });
    expect(pas({ hasInstallScript: true }, { hasInstallScript: true })).toMatchObject({ ok: true });
    expect(pas({ hasInstallScript: true }, {})).toMatchObject({ ok: true });
    // The same for a new copy, and the lines say it.
    const copie = "node_modules/next/node_modules/hyparquet";
    for (const valeur of [1, "true", {}]) {
      expect(
        refuse(avecEntree(copie, hy("1.34.2", { hasInstallScript: valeur }))),
        JSON.stringify(valeur),
      ).toMatchObject({
        ok: false,
        raison: forme,
      });
    }
    expect(
      changementsDuVerrou(avant, avecEntree(copie, hy("1.34.2", { hasInstallScript: true }))).find((l) => l.ajoute),
    ).toMatchObject({ scriptApres: true, anomalie: "un paquet nouveau a un script d'installation" });

    // (b) A field that no entry of the lock file carries: refused, on a changed version, on a new copy and on a flag-only move.
    for (const champ of [
      "deprecated",
      "scripts",
      "bundledDependencies",
      "extraneous",
      "gitHead",
      "exports",
      "main",
      "private",
      "_id",
    ]) {
      expect(pas({}, { [champ]: "x" }), champ).toMatchObject({
        ok: false,
        raison: "une entrée du verrou a un champ inconnu",
      });
      expect(refuse(avecEntree(copie, hy("1.34.2", { [champ]: "x" }))), champ).toMatchObject({
        ok: false,
        raison: "une entrée du verrou a un champ inconnu",
      });
      expect(pas({ [champ]: "x" }, { [champ]: "x" }), champ).toMatchObject({
        ok: false,
        raison: "une entrée du verrou a un champ inconnu",
      });
    }
    // The fields that the lock file of this repository carries are plain, and so is the key's own name.
    for (const [champ, valeur] of [
      ["engines", { node: ">=20" }],
      ["funding", { type: "github", url: "https://exemple.invalid/f" }],
      ["license", "MIT"],
      ["workspaces", ["packages/*"]],
      ["name", "hyparquet"],
    ] as const) {
      expect(pas({ [champ]: valeur }, { [champ]: valeur }), champ).toMatchObject({ ok: true });
    }
    // Every field of every entry of this repository's own lock file is one of them.
    const reel = JSON.parse(readFileSync("package-lock.json", "utf8")) as Verrou;
    const champsDuVerrou = new Set<string>();
    for (const [cle, e] of Object.entries(reel.packages ?? {})) {
      if (cle !== "" && e !== null) for (const champ of Object.keys(e)) champsDuVerrou.add(champ);
    }
    expect([...champsDuVerrou].filter((champ) => !CHAMPS_CONNUS.has(champ))).toEqual([]);

    // (c) The platforms of a changed version are the same lists, as sets: an empty list is no limit and « !x » is a negation, so
    // no list is judged narrower or wider than another; an absent list is not an empty one.
    for (const champ of ["os", "cpu", "libc"]) {
      for (const [avantExtra, apresExtra] of [
        [{ [champ]: ["linux"] }, { [champ]: ["linux"] }],
        [{ [champ]: ["linux", "darwin"] }, { [champ]: ["darwin", "linux"] }], // an order that moves
        [{ [champ]: ["!win32", "!aix"] }, { [champ]: ["!aix", "!win32"] }],
        [{ [champ]: [] }, { [champ]: [] }],
        [{}, {}],
      ] as [Record<string, unknown>, Record<string, unknown>][]) {
        expect(pas(avantExtra, apresExtra), `${champ} ${JSON.stringify([avantExtra, apresExtra])}`).toMatchObject({
          ok: true,
        });
      }
      for (const [avantExtra, apresExtra] of [
        [{ [champ]: ["linux"] }, { [champ]: ["linux", "win32"] }], // an entry added
        [{ [champ]: ["linux", "darwin"] }, { [champ]: ["linux"] }], // an entry dropped
        [{ [champ]: ["linux"] }, { [champ]: ["win32"] }],
        [{ [champ]: ["linux"] }, {}],
        [{}, { [champ]: ["linux"] }],
        [{ [champ]: ["!win32"] }, { [champ]: ["linux"] }], // a negation is not a list of what it leaves
        [{ [champ]: ["linux"] }, { [champ]: ["!win32"] }],
        [{ [champ]: [] }, { [champ]: ["linux"] }], // no limit is not a limit
        [{ [champ]: ["linux"] }, { [champ]: [] }],
        [{ [champ]: [] }, {}], // an empty list is not an absent one
        [{}, { [champ]: [] }],
      ] as [Record<string, unknown>, Record<string, unknown>][]) {
        expect(pas(avantExtra, apresExtra), `${champ} ${JSON.stringify([avantExtra, apresExtra])}`).toMatchObject({
          ok: false,
          raison: "un paquet ajoute une dépendance ou une commande, ou change les paquets qu'il embarque",
        });
      }
      for (const mauvaise of ["linux", [1], [["linux"]], { 0: "linux" }, null]) {
        expect(pas({}, { [champ]: mauvaise }), `${champ} ${JSON.stringify(mauvaise)}`).toMatchObject({
          ok: false,
          raison: forme,
        });
      }
    }

    // (d) The flags of the graph are the same on a changed version, and real booleans.
    for (const champ of ["dev", "optional", "devOptional", "peer"]) {
      expect(pas({ [champ]: true }, { [champ]: true }), champ).toMatchObject({ ok: true });
      expect(pas({ [champ]: false }, {}), champ).toMatchObject({ ok: true });
      for (const [avantExtra, apresExtra] of [
        [{ [champ]: true }, {}],
        [{}, { [champ]: true }],
        [{ [champ]: false }, { [champ]: true }],
      ] as [Record<string, unknown>, Record<string, unknown>][]) {
        expect(pas(avantExtra, apresExtra), `${champ} ${JSON.stringify([avantExtra, apresExtra])}`).toMatchObject({
          ok: false,
          raison: "un paquet ajoute une dépendance ou une commande, ou change les paquets qu'il embarque",
        });
      }
      for (const mauvaise of ["true", 1, {}, null]) {
        expect(pas({}, { [champ]: mauvaise }), `${champ} ${JSON.stringify(mauvaise)}`).toMatchObject({
          ok: false,
          raison: forme,
        });
      }
      // Where the package is needed may still move on its own, with no new version (the graph moved).
      expect(
        refuseSurEntree(
          "node_modules/a",
          { ...hy("1.0.0"), resolved: adresseDeLArchive("a", "1.0.0"), [champ]: true },
          { ...hy("1.0.0"), resolved: adresseDeLArchive("a", "1.0.0") },
        ),
      ).toMatchObject({ ok: true });
    }

    // (e) The marks of the peer dependencies: the names that are kept keep their mark; a mark may go away, none comes.
    const avecMarque = { peerDependencies: { a: "^1.0.0" }, peerDependenciesMeta: { a: { optional: true } } };
    expect(pas(avecMarque, avecMarque)).toMatchObject({ ok: true });
    expect(pas(avecMarque, { peerDependencies: { a: "^1.0.0" } })).toMatchObject({ ok: true });
    for (const apresExtra of [
      { peerDependencies: { a: "^1.0.0" }, peerDependenciesMeta: { a: { optional: false } } },
      { peerDependencies: { a: "^1.0.0" }, peerDependenciesMeta: { a: { optional: true }, b: { optional: true } } },
    ]) {
      expect(pas(avecMarque, apresExtra), JSON.stringify(apresExtra)).toMatchObject({ ok: false });
    }
    expect(pas({ peerDependencies: { a: "^1.0.0" } }, avecMarque)).toMatchObject({ ok: false });
    for (const mauvaise of ["x", ["a"], { a: true }, { a: null }, { a: "optional" }]) {
      expect(pas({}, { peerDependenciesMeta: mauvaise }), JSON.stringify(mauvaise)).toMatchObject({
        ok: false,
        raison: forme,
      });
    }

    // (f) A command is compared by its names only when `bin` is an object; a text, a list or null is compared whole.
    expect(pas({ bin: "bin/h.js" }, { bin: "bin/h.js" })).toMatchObject({ ok: true });
    expect(pas({ bin: ["h"] }, { bin: ["h"] })).toMatchObject({ ok: true });
    expect(pas({ bin: null }, { bin: null })).toMatchObject({ ok: true });
    for (const [avantExtra, apresExtra] of [
      [{ bin: "bin/h.js" }, { bin: "bin/autre.js" }],
      [{ bin: ["h"] }, { bin: ["autre"] }],
      [{ bin: ["h"] }, { bin: ["h", "g"] }],
      [{ bin: null }, { bin: { h: "bin/h.js" } }],
      [{ bin: { h: "bin/h.js" } }, { bin: ["h"] }],
      [{ bin: "bin/h.js" }, {}],
    ] as [Record<string, unknown>, Record<string, unknown>][]) {
      expect(pas(avantExtra, apresExtra), JSON.stringify([avantExtra, apresExtra])).toMatchObject({ ok: false });
    }
    // A new copy brings no more than an entry of that package had: platforms, flags and marks too.
    const copieDe = (origine: Record<string, unknown>, nouvelle: Record<string, unknown>) =>
      refuse(
        verrou({
          "node_modules/hyparquet": entree("1.35.0", origine),
          "node_modules/next": entree("16.5.2"),
          "node_modules/next/node_modules/hyparquet": entree("1.34.2", nouvelle),
        }),
        {
          verrouAvant: verrou({
            "node_modules/hyparquet": entree("1.34.2", origine),
            "node_modules/next": entree("16.5.2"),
          }),
        },
      );
    expect(copieDe({ os: ["linux", "darwin"] }, { os: ["darwin", "linux"] })).toMatchObject({ ok: true });
    expect(copieDe({ os: ["linux", "darwin"] }, { os: ["linux"] })).toMatchObject({ ok: false });
    expect(copieDe({ os: ["linux"] }, { os: ["linux"], dev: true })).toMatchObject({ ok: false });
    expect(copieDe({ dev: true }, { dev: true })).toMatchObject({ ok: true });
    expect(copieDe({ os: ["linux"] }, { os: ["linux", "win32"] })).toMatchObject({ ok: false });
    expect(copieDe({ os: ["linux"] }, {})).toMatchObject({ ok: false });
    expect(copieDe({}, { os: ["linux"] })).toMatchObject({ ok: false });
    expect(copieDe({ cpu: [] }, { cpu: ["x64"] })).toMatchObject({ ok: false });
    expect(copieDe({ libc: ["!musl"] }, { libc: ["glibc"] })).toMatchObject({ ok: false });
    expect(
      copieDe(
        { peerDependencies: { a: "^1" }, peerDependenciesMeta: { a: { optional: true } } },
        { peerDependencies: { a: "^1" }, peerDependenciesMeta: { a: { optional: false } } },
      ),
    ).toMatchObject({ ok: false });
  });

  it("refuses a key that leaves node_modules or that no package has, whatever it holds", () => {
    for (const cle of [
      "node_modules/..",
      "node_modules/.",
      "node_modules/a/node_modules/..",
      "node_modules/../x",
      "node_modules/.bin",
      "node_modules/-x",
      "node_modules/~x",
      "node_modules/@/x",
      "node_modules/@scope",
      "node_modules/@.x/y",
      "node_modules/a//b",
      "node_modules/a/node_modules/",
    ]) {
      const lignes = changementsDuVerrou(avant, avecEntree(cle, entree("1.0.0")));
      const ligne = lignes.find((l) => l.cle === cle);
      expect(ligne, cle).toMatchObject({
        nom: null,
        anomalie: "une entrée du verrou n'est pas un paquet de node_modules",
      });
      expect(refuse(avecEntree(cle, entree("1.0.0"))).ok, cle).toBe(false);
    }
    // The shapes that npm does write are all taken: scopes, dots, an underscore, digits, tildes.
    for (const cle of [
      "node_modules/a",
      "node_modules/@scope/pkg",
      "node_modules/a/node_modules/@b/c",
      "node_modules/_x",
      "node_modules/a.b-c~d_e",
      "node_modules/1to3",
      "node_modules/@types/node",
    ]) {
      expect(changementsDuVerrou(verrou({}), verrou({ [cle]: entree("1.0.0") }))[0]?.nom, cle).not.toBeNull();
    }
  });

  it("counts a new minor version below 1.0 as a major one: it breaks, as esbuild's does", () => {
    expect(genreDeMiseAJour("0.28.2", "0.29.0")).toBe("majeure");
    expect(genreDeMiseAJour("0.28.2", "0.28.3")).toBe("corrective");
    expect(genreDeMiseAJour("0.28.2", "0.27.9")).toBe("inconnu");
    expect(genreDeMiseAJour("1.28.2", "1.29.0")).toBe("mineure");
    const apres = verrou({ "node_modules/esbuild": entree("0.29.0"), "node_modules/next": entree("16.5.2") });
    const avantEsbuild = verrou({ "node_modules/esbuild": entree("0.28.2"), "node_modules/next": entree("16.5.2") });
    const lu = examinerMiseAJour({
      fichiers: FICHIERS,
      manifeste: { avant: manifeste({ esbuild: "0.28.2" }), apres: manifeste({ esbuild: "0.29.0" }) },
      verrou: { avant: avantEsbuild, apres },
    });
    expect(lu).toMatchObject({ ok: false, raison: "une version majeure", genre: "majeure" });
  });

  it("counts a new minor version below 1.0 as a major one, except for a development-only package that nothing names", () => {
    // The rule holds for every package of the runtime, for what package.json names and for what the collection runs on; a
    // package that only a development tool needs (`dev` before and after) follows plain semver: « mineure ».
    expect(genreDeMiseAJour("0.160.0", "0.161.0", false)).toBe("mineure");
    expect(genreDeMiseAJour("0.160.0", "0.160.1", false)).toBe("corrective");
    expect(genreDeMiseAJour("0.160.0", "1.0.0", false)).toBe("majeure");
    expect(genreDeMiseAJour("0.160.0", "0.159.0", false)).toBe("inconnu");
    expect(genreDeMiseAJour("0.160.0", "0.161.0", true)).toBe("majeure");
    expect(genreDeMiseAJour("0.160.0", "0.161.0")).toBe("majeure");

    const transitif = (
      avantV: string,
      apresV: string,
      nom = "@oxc-project/types",
      direct = false,
      drapeaux: Record<string, unknown> = { dev: true },
    ) => {
      const cle = `node_modules/${nom}`;
      const autre = { "node_modules/next": entree("16.5.2") };
      return examinerMiseAJour({
        fichiers: FICHIERS,
        manifeste: {
          avant: manifeste(direct ? { [nom]: avantV } : {}),
          apres: manifeste(direct ? { [nom]: apresV } : {}),
        },
        verrou: {
          avant: verrou({ ...autre, [cle]: entree(avantV, drapeaux) }),
          apres: verrou({ ...autre, [cle]: entree(apresV, drapeaux) }),
        },
      });
    };
    // Development-only and named by nobody: a new minor version below 1.0 is a plain minor one.
    expect(transitif("0.160.0", "0.161.0")).toEqual({ ok: true, genre: "mineure", collecte: false });
    expect(transitif("0.160.0", "0.160.1")).toEqual({ ok: true, genre: "corrective", collecte: false });
    // Still never a new major version, nor a step that is no step.
    expect(transitif("0.160.0", "1.0.0")).toMatchObject({ ok: false, genre: "majeure" });
    expect(transitif("0.160.0", "0.159.0")).toMatchObject({ ok: false });
    // The runtime stays strict, whatever the package: a package of the production (no flag), an optional one, a peer one,
    // one that is a development tool's and also the runtime's (`devOptional`).
    for (const [nom, avantV, apresV] of [
      ["scheduler", "0.28.2", "0.29.0"],
      ["sharp", "0.35.1", "0.36.0"],
    ] as const) {
      expect(transitif(avantV, apresV, nom, false, {}), nom).toMatchObject({ ok: false, genre: "majeure" });
      expect(transitif(avantV, apresV, nom, false, { optional: true }), nom).toMatchObject({
        ok: false,
        genre: "majeure",
      });
      expect(transitif(avantV, apresV, nom, false, { peer: true }), nom).toMatchObject({ ok: false, genre: "majeure" });
      expect(transitif(avantV, apresV, nom, false, { devOptional: true }), nom).toMatchObject({
        ok: false,
        genre: "majeure",
      });
    }
    // Its patches are still plain ones.
    expect(transitif("0.28.2", "0.28.3", "scheduler", false, {})).toEqual({
      ok: true,
      genre: "corrective",
      collecte: false,
    });
    // The same development-only package, named by the manifest: a dependency of the site counts as before.
    expect(transitif("0.160.0", "0.161.0", "@oxc-project/types", true)).toMatchObject({
      ok: false,
      raison: "une version majeure",
      genre: "majeure",
    });
    // A package of the collection counts as before, development-only or not.
    for (const nom of ["esbuild", "@esbuild/linux-x64", "hyparquet", "tsx", "dns-packet"]) {
      expect(transitif("0.28.2", "0.29.0", nom), nom).toMatchObject({ ok: false, genre: "majeure" });
      expect(transitif("0.28.2", "0.28.3", nom), nom).toMatchObject({ ok: true, genre: "corrective", collecte: true });
    }
    // The line of the lock file says which package the entry holds, by its real name.
    const lignes = changementsDuVerrou(
      verrou({ "node_modules/x": entree("1.0.0", { dev: true }) }),
      verrou({ "node_modules/x": entree("1.0.1", { dev: true, name: "x" }) }),
    );
    expect(lignes.map((l) => [l.nom, l.nomReel, l.devSeul])).toEqual([["x", "x", true]]);
    // A devDependency is a dependency of the site as well.
    const dev = (apresV: string) =>
      examinerMiseAJour({
        fichiers: FICHIERS,
        manifeste: {
          avant: manifeste({}, { devDependencies: { vitest: "0.28.2" } }),
          apres: manifeste({}, { devDependencies: { vitest: apresV } }),
        },
        verrou: {
          avant: verrou({ "node_modules/vitest": entree("0.28.2") }),
          apres: verrou({ "node_modules/vitest": entree(apresV) }),
        },
      });
    expect(dev("0.29.0")).toMatchObject({ ok: false, genre: "majeure" });
    expect(dev("0.28.3")).toMatchObject({ ok: true, genre: "corrective" });
  });

  it("applies the same rule to a new copy of a package that the lock file already held", () => {
    const copie = (nom: string, direct: boolean, drapeaux: Record<string, unknown> = { dev: true }) => {
      const cleDeLaCopie = `node_modules/x/node_modules/${nom}`;
      return examinerMiseAJour({
        fichiers: FICHIERS,
        manifeste: {
          avant: manifeste(direct ? { [nom]: "0.160.0" } : {}),
          apres: manifeste(direct ? { [nom]: "0.161.0" } : {}),
        },
        verrou: {
          avant: verrou({ "node_modules/x": entree("1.0.0"), [`node_modules/${nom}`]: entree("0.160.0", drapeaux) }),
          apres: verrou({
            "node_modules/x": entree("1.0.0"),
            [`node_modules/${nom}`]: entree("0.161.0", drapeaux),
            [cleDeLaCopie]: entree("0.161.0", drapeaux),
          }),
        },
      });
    };
    expect(copie("@oxc-project/types", false)).toEqual({ ok: true, genre: "mineure", collecte: false });
    expect(copie("@oxc-project/types", true)).toMatchObject({ ok: false, genre: "majeure" });
    expect(copie("esbuild", false)).toMatchObject({ ok: false, genre: "majeure" });
    // A package of the runtime: strict, as for a changed entry.
    expect(copie("scheduler", false, {})).toMatchObject({ ok: false, genre: "majeure" });
    expect(copie("sharp", false, { optional: true })).toMatchObject({ ok: false, genre: "majeure" });
  });
});

describe("an update that fixes an advisory", () => {
  const avis = (ghsa: string, extra: Record<string, unknown> = {}) => ({ ghsa_id: ghsa, withdrawn_at: null, ...extra });
  const A = "GHSA-2345-cfgh-jmpq";
  const B = "GHSA-rvwx-9988-ccff";

  it("is one whose old versions had an advisory that no new version has", () => {
    expect(corrigeUnAvis([avis(A)], [])).toBe(true);
    expect(corrigeUnAvis([avis(A), avis(B)], [avis(B)])).toBe(true);
    // The advisory is still there for a new version: nothing is fixed. A new advisory is not a fix.
    expect(corrigeUnAvis([avis(A)], [avis(A)])).toBe(false);
    expect(corrigeUnAvis([], [avis(A)])).toBe(false);
    expect(corrigeUnAvis([], [])).toBe(false);
  });

  it("never counts a withdrawn advisory, an identifier that is not one, or an answer that is not a list", () => {
    expect(corrigeUnAvis([avis(A, { withdrawn_at: "2026-12-01T00:00:00Z" })], [])).toBe(false);
    for (const mauvais of ["GHSA-1", "ghsa-2345-cfgh-jmpq", "CVE-2026-0001", "GHSA-2345-cfgh-jmpq-x", "", null, 7]) {
      expect(corrigeUnAvis([avis(mauvais as string)], []), String(mauvais)).toBe(false);
    }
    expect(corrigeUnAvis("pas une liste", [])).toBe(false);
    expect(corrigeUnAvis([null, 3, {}], [])).toBe(false);
  });
});

const controle = (nom: string, conclusion: string | null, extra: Record<string, unknown> = {}) => ({
  id: 1,
  name: nom,
  status: conclusion === null ? "in_progress" : "completed",
  conclusion,
  started_at: "2026-12-19T10:00:00Z",
  completed_at: conclusion === null ? null : "2026-12-19T10:30:00Z",
  app: { id: ID_APPLICATION_ACTIONS },
  ...extra,
});
const TOUS_VERTS = CONTROLES_EXIGES.map((nom) => controle(nom, "success"));

describe("the checks that main requires", () => {
  it("are three: the CI's two jobs and the forbidden words", () => {
    expect(CONTROLES_EXIGES).toEqual(["check", "e2e-public", "mots-interdits"]);
    // The names are those of the jobs that make them.
    const ci = readFileSync(".github/workflows/ci.yml", "utf8");
    expect(ci).toMatch(/^ {2}check:$/m);
    expect(ci).toMatch(/^ {2}e2e-public:$/m);
    expect(readFileSync(".github/workflows/mots-interdits.yml", "utf8")).toMatch(/^ {2}mots-interdits:$/m);
    expect(ci).toMatch(/^name: CI$/m);
    expect(readFileSync(".github/workflows/mots-interdits.yml", "utf8")).toMatch(/^name: Mots interdits$/m);
  });

  it("are green only when all three ended well, and say since when", () => {
    const lu = etatDesControles(TOUS_VERTS);
    expect(lu).toMatchObject({ verts: true, rouges: [], attente: [], vertDepuis: "2026-12-19T10:30:00.000Z" });
  });

  it("do not say since when they are green when an end date is missing or cannot be read: never « long enough »", () => {
    for (const fin of [null, undefined, "", "pas une date", 0]) {
      const lu = etatDesControles([controle("check", "success", { completed_at: fin }), ...TOUS_VERTS.slice(1)]);
      expect(lu, String(fin)).toMatchObject({ verts: true, rouges: [], attente: [], vertDepuis: null });
      // One date that is there does not stand for the one that is not: the unknown one may be the latest.
      const dernier = etatDesControles([
        controle("check", "success", { completed_at: fin }),
        controle("e2e-public", "success", { completed_at: "2026-12-19T04:00:00Z" }),
        controle("mots-interdits", "success"),
      ]);
      expect(dernier.vertDepuis, String(fin)).toBeNull();
    }
  });

  it("are not green while one runs, is missing, or ended badly; the latest run of a name counts", () => {
    expect(etatDesControles([...TOUS_VERTS.slice(0, 2)])).toMatchObject({ verts: false, attente: ["mots-interdits"] });
    expect(etatDesControles([...TOUS_VERTS.slice(0, 2), controle("mots-interdits", null)])).toMatchObject({
      verts: false,
      attente: ["mots-interdits"],
    });
    for (const conclusion of ["failure", "cancelled", "timed_out", "skipped", "neutral"]) {
      const lu = etatDesControles([...TOUS_VERTS.slice(0, 2), controle("mots-interdits", conclusion)]);
      expect(lu, conclusion).toMatchObject({ verts: false, rouges: ["mots-interdits"] });
    }
    // A re-run that ended well replaces the first attempt, which had failed; the opposite too.
    const relance = [
      controle("check", "failure", { id: 5, started_at: "2026-12-19T09:00:00Z" }),
      controle("check", "success", { id: 6, started_at: "2026-12-19T11:00:00Z" }),
      ...TOUS_VERTS.slice(1),
    ];
    expect(etatDesControles(relance).verts).toBe(true);
    expect(etatDesControles([relance[1]!, relance[0]!, ...TOUS_VERTS.slice(1)]).verts).toBe(true);
    expect(
      etatDesControles([
        controle("check", "success", { id: 5, started_at: "2026-12-19T09:00:00Z" }),
        controle("check", "failure", { id: 6, started_at: "2026-12-19T11:00:00Z" }),
        ...TOUS_VERTS.slice(1),
      ]).verts,
    ).toBe(false);
  });

  it("never count a check run of another app, whatever its name", () => {
    const faux = TOUS_VERTS.map((c) => ({ ...c, app: { id: 1 } }));
    expect(etatDesControles(faux).verts).toBe(false);
  });

  it("runs again only the run of a check that failed at its first attempt, for this very commit", () => {
    const run = (extra: Record<string, unknown>) => ({
      id: 10,
      name: "CI",
      event: "pull_request",
      head_sha: SHA,
      conclusion: "failure",
      run_attempt: 1,
      ...extra,
    });
    const lu = (executions: Record<string, unknown>[]) =>
      relancesDeControles(executions as unknown as Parameters<typeof relancesDeControles>[0], SHA);
    expect(lu([run({})])).toEqual([10]);
    expect(lu([run({ name: "Mots interdits", id: 11, conclusion: "timed_out" })])).toEqual([11]);
    expect(lu([run({ run_attempt: 2 })])).toEqual([]);
    expect(lu([run({ conclusion: "success" })])).toEqual([]);
    expect(lu([run({ head_sha: "b".repeat(40) })])).toEqual([]);
    expect(lu([run({ name: "Collecte" })])).toEqual([]);
    expect(lu([run({ event: "push" })])).toEqual([]);
  });
});

const rapport = (gardes: { nom: string; ok: boolean }[]) => ({ date: "2026-12-19", publiable: false, gardes });
const BONNES_GARDES = GARDES_DE_L_ESSAI.map((nom) => ({ nom, ok: true }));
const TRAVAUX_VERTS = TRAVAUX_DE_L_ESSAI.map((nom) => ({ name: nom, conclusion: "success" }));
const run = (extra: Record<string, unknown> = {}) => ({
  id: 77,
  run_attempt: 1,
  status: "completed",
  conclusion: "success",
  created_at: "2026-12-19T09:00:00Z",
  updated_at: "2026-12-19T11:00:00Z",
  ...extra,
});
/** The last change of what the collection runs on: the day before the trial began. */
const CHANGEMENT_ANCIEN = "2026-12-18T10:00:00.000Z";
const essai = (extra: Partial<Parameters<typeof etatDeLEssai>[0]> = {}) =>
  etatDeLEssai({
    run: run(),
    changementDeLaCollecte: CHANGEMENT_ANCIEN,
    jobs: TRAVAUX_VERTS,
    artefact: { id: 900, expired: false },
    lecture: { rapport: rapport(BONNES_GARDES), resume: "## Collecte du 2026-12-19 (essai)\n" },
    maintenant: utc("2026-12-19T13:00:00"),
    ...extra,
  });

describe("the trial of the collection, for the exact commit of a pull request", () => {
  it("is green when its four jobs ended well and every guard of its report is green", () => {
    expect(essai()).toMatchObject({ etat: "vert", id: 77, artefact: 900, fin: "2026-12-19T11:00:00Z" });
  });

  it("lets the witnesses be red (the sample may miss them) and no other guard", () => {
    expect(GARDES_SANS_OBJET_A_L_ESSAI).toEqual(["témoins concordants"]);
    const sansTemoins = rapport(BONNES_GARDES.map((g) => (g.nom === "témoins concordants" ? { ...g, ok: false } : g)));
    expect(essai({ lecture: { rapport: sansTemoins, resume: "" } }).etat).toBe("vert");
    const rouge = rapport(BONNES_GARDES.map((g) => (g.nom.startsWith("échecs") ? { ...g, ok: false } : g)));
    expect(essai({ lecture: { rapport: rouge, resume: "" } })).toMatchObject({ etat: "rouge", artefact: 900 });
  });

  it("wants every guard of the collection in the report: a report that lacks one is no proof", () => {
    // One guard only, though green, is not the report of a whole trial (the old rule took any list that was not empty).
    const une = rapport([{ nom: "collecte menée à son terme", ok: true }]);
    expect(essai({ lecture: { rapport: une, resume: "" } })).toMatchObject({
      etat: "rouge",
      raison: "un garde-fou attendu manque au rapport de l'essai",
    });
    for (const absente of GARDES_DE_L_ESSAI.filter((nom) => !GARDES_SANS_OBJET_A_L_ESSAI.includes(nom))) {
      const sans = rapport(BONNES_GARDES.filter((g) => g.nom !== absente));
      expect(essai({ lecture: { rapport: sans, resume: "" } }).etat, absente).toBe("rouge");
    }
    // The witnesses may be absent as well as red; a guard that is not in the list but is red still counts.
    const sansTemoins = rapport(BONNES_GARDES.filter((g) => g.nom !== "témoins concordants"));
    expect(essai({ lecture: { rapport: sansTemoins, resume: "" } }).etat).toBe("vert");
    const inconnue = rapport([...BONNES_GARDES, { nom: "une garde nouvelle", ok: false }]);
    expect(essai({ lecture: { rapport: inconnue, resume: "" } }).etat).toBe("rouge");
  });

  it("is not a proof when it stopped at its deadline (the partial trial), whatever its guards say", () => {
    expect(
      essai({
        lecture: { rapport: rapport(BONNES_GARDES), resume: `- ${PHRASE_ESSAI_PARTIEL} : sa première passe...` },
      }).etat,
    ).toBe("partiel");
  });

  it("is absent, running, failed, or kept as a plain fact when nothing can be read", () => {
    expect(essai({ run: null })).toEqual({ etat: "absent" });
    expect(essai({ run: run({ status: "in_progress", conclusion: null }) })).toMatchObject({ etat: "en-cours" });
    expect(essai({ run: run({ conclusion: "failure", run_attempt: 2 }) })).toMatchObject({
      etat: "echec",
      tentative: 2,
    });
    expect(essai({ run: run({ conclusion: "cancelled" }) }).etat).toBe("echec");
    expect(essai({ artefact: { id: 900, expired: true } }).etat).toBe("expire");
    expect(essai({ artefact: null }).etat).toBe("expire");
    expect(essai({ lecture: { rapport: { gardes: [] }, resume: "" } }).etat).toBe("rouge");
    // A report that downloads but that is no report: red, the trial is made again.
    expect(essai({ lecture: { rapport: null, resume: "" } }).etat).toBe("rouge");
    expect(essai({ lecture: { rapport: rapport(BONNES_GARDES), resume: null } }).etat).toBe("rouge");
  });

  it("keeps the artifact of a run that failed, for it to be deleted before the run is made again", () => {
    const rate = essai({ run: run({ conclusion: "failure" }), artefact: { id: 901, expired: false } });
    expect(rate).toMatchObject({ etat: "echec", artefact: 901 });
    expect(essai({ run: run({ conclusion: "failure" }), artefact: { id: 901, expired: true } })).toMatchObject({
      etat: "echec",
      artefact: null,
    });
    expect(essai({ run: run({ conclusion: "failure" }), artefact: null })).toMatchObject({ artefact: null });
  });

  it("reads a report that cannot be downloaded again at the next turn, and as red only after 18 hours", () => {
    expect(LECTURE_ILLISIBLE_HEURES_MAX).toBe(18);
    // The run ended at 11:00 UTC: at 13:00 it is two hours old.
    expect(essai({ lecture: null })).toMatchObject({ etat: "illisible", id: 77, tentative: 1, artefact: 900 });
    expect(essai({ lecture: undefined }).etat).toBe("illisible");
    expect(essai({ lecture: null, maintenant: utc("2026-12-20T04:59:00") }).etat).toBe("illisible");
    expect(essai({ lecture: null, maintenant: utc("2026-12-20T05:00:00") })).toMatchObject({
      etat: "rouge",
      artefact: 900,
    });
    // Without a clock or a date nothing is read as red on the time.
    expect(essai({ lecture: null, maintenant: undefined }).etat).toBe("illisible");
    expect(essai({ lecture: null, run: run({ updated_at: undefined }) }).etat).toBe("illisible");
  });

  it("is partial when a job that must measure was skipped, though the run ended well", () => {
    const sansSeconde = TRAVAUX_VERTS.map((j) => (j.name === "mesurer-2" ? { ...j, conclusion: "skipped" } : j));
    expect(essai({ jobs: sansSeconde }).etat).toBe("partiel");
    expect(essai({ jobs: null }).etat).toBe("partiel");
  });

  it("is no proof when a commit of main touched what the collection runs on after the trial began", () => {
    // The trial began at 09:00 UTC. A change at 08:59 is in the merge it ran on; one at 09:00 sharp, or after, is not.
    expect(essai({ changementDeLaCollecte: "2026-12-19T08:59:59.000Z" }).etat).toBe("vert");
    for (const changement of ["2026-12-19T09:00:00.000Z", "2026-12-19T09:00:01.000Z", "2026-12-19T12:00:00.000Z"]) {
      expect(essai({ changementDeLaCollecte: changement }), changement).toMatchObject({
        etat: "perime",
        id: 77,
        tentative: 1,
      });
    }
    // Whatever the trial says: green, failed, running or partial, it is older than main, and it is not run again.
    for (const extra of [
      { run: run({ conclusion: "failure" }) },
      { run: run({ status: "in_progress", conclusion: null }) },
      { jobs: TRAVAUX_VERTS.slice(0, 2) },
      { lecture: { rapport: null, resume: null } },
      { artefact: null },
    ]) {
      expect(essai({ ...extra, changementDeLaCollecte: "2026-12-19T10:00:00.000Z" }).etat).toBe("perime");
    }
    // No commit ever touched it: nothing is older. A change that is not known is no proof of the contrary.
    expect(essai({ changementDeLaCollecte: null }).etat).toBe("vert");
    expect(essai({ changementDeLaCollecte: undefined }).etat).toBe("perime");
    expect(essai({ changementDeLaCollecte: "pas une date" }).etat).toBe("perime");
    // A run with no date of its own, or a date that cannot be read, is read as older.
    expect(essai({ run: run({ created_at: undefined }) }).etat).toBe("perime");
    expect(essai({ run: run({ created_at: "hier" }) }).etat).toBe("perime");
    // Without a run there is nothing to be older.
    expect(essai({ run: null, changementDeLaCollecte: "2026-12-19T12:00:00.000Z" })).toEqual({ etat: "absent" });
  });

  it("names the jobs and the guards that collecte.yml and collecter.ts really have", () => {
    const collecte = readFileSync(".github/workflows/collecte.yml", "utf8");
    for (const nom of TRAVAUX_DE_L_ESSAI) expect(collecte, nom).toMatch(new RegExp(`^ {2}${nom}:$`, "m"));
    // Every guard of the collection, and no other: the list that the collection writes (its first guard, the stop at the
    // deadline, comes from pipeline/garde.ts).
    const collecter = readFileSync("pipeline/cli/collecter.ts", "utf8");
    const liste = collecter.slice(
      collecter.indexOf("const gardes: Garde[] = ["),
      collecter.indexOf("const publiable = gardes.every"),
    );
    const ecrits = [...liste.matchAll(/\bnom: "([^"]+)"/g)].map((m) => m[1]);
    expect(readFileSync("pipeline/garde.ts", "utf8")).toContain('nom: "collecte menée à son terme"');
    expect(["collecte menée à son terme", ...ecrits].sort()).toEqual([...GARDES_DE_L_ESSAI].sort());
    for (const nom of GARDES_SANS_OBJET_A_L_ESSAI) expect(GARDES_DE_L_ESSAI).toContain(nom);
    expect(collecter).toContain(PHRASE_ESSAI_PARTIEL);
    // The artifact and the files the report is read from.
    expect(collecte).toContain("name: collecte");
    expect(collecte).toContain("travail/rapport.json");
    expect(collecte).toContain("travail/resume.md");
  });
});

const verts: Controles = { verts: true, rouges: [], attente: [], vertDepuis: "2026-12-19T08:00:00.000Z" };
const COLLECTE = { ok: true, genre: "mineure", collecte: true } as const;
const SANS_COLLECTE = { ok: true, genre: "corrective", collecte: false } as const;
const pr = (extra: Partial<PrAExaminer> = {}): PrAExaminer => ({
  numero: 163,
  sha: SHA,
  creee: "2026-12-12T05:00:00Z",
  ecosysteme: "npm",
  fusionAuto: false,
  mergeable: true,
  maj: COLLECTE,
  controles: verts,
  relancesControles: [],
  essai: { etat: "vert", id: 77, tentative: 1, artefact: 900 },
  ...extra,
});
const tour = (prs: PrAExaminer[], extra: Partial<Parameters<typeof decider>[0]> = {}): ReturnType<typeof decider> =>
  decider({
    maintenant: utc("2026-12-19T13:00:00"),
    jourPublie: "2026-12-19",
    collectesEnCours: 0,
    essais: { enCours: 0, derniereFin: null },
    derniereFusion: { lue: true, le: null },
    prs,
    ...extra,
  });
const echec = (extra: Partial<Essai> = {}) => ({ etat: "echec", id: 77, tentative: 1, ...extra }) as Essai;

describe("the plan of a turn", () => {
  it("merges an update of the collection whose checks and real trial are green, in the window, the day published", () => {
    const plan = tour([pr()]);
    expect(plan.fusionner).toEqual([{ numero: 163, sha: SHA, collecte: true, securite: false }]);
    expect(plan.relancer).toEqual([]);
    expect(plan.fermer).toEqual([]);
  });

  it("merges after midnight on the day just ended, and at 01:29 but not at 01:30", () => {
    const apresMinuit = { maintenant: utc("2026-12-20T00:41:00"), jourPublie: "2026-12-19" };
    expect(tour([pr()], apresMinuit).fusionner).toHaveLength(1);
    expect(tour([pr()], { ...apresMinuit, maintenant: utc("2026-12-20T01:29:00") }).fusionner).toHaveLength(1);
    expect(tour([pr()], { ...apresMinuit, maintenant: utc("2026-12-20T01:30:00") }).fusionner).toEqual([]);
  });

  it("waits, and says why, outside the window, before the day's publication, or during a collection", () => {
    const dehors = tour([pr()], { maintenant: utc("2026-12-19T08:00:00") });
    expect(dehors.fusionner).toEqual([]);
    expect(dehors.notes.join("\n")).toContain("attend 12:00 UTC");
    const nonPublie = tour([pr()], { jourPublie: "2026-12-18" });
    expect(nonPublie.fusionner).toEqual([]);
    expect(nonPublie.notes.join("\n")).toContain("attend la publication du 2026-12-19");
    expect(tour([pr()], { jourPublie: null }).fusionner).toEqual([]);
    const enCours = tour([pr()], { collectesEnCours: 1 });
    expect(enCours.fusionner).toEqual([]);
    expect(enCours.notes.join("\n")).toContain("une collecte du jour tourne");
  });

  it("never merges one that touches the collection without a green trial of its exact version", () => {
    for (const essaiDeLaPr of [
      null,
      { etat: "absent" },
      { etat: "en-cours", id: 1, tentative: 1 },
      echec(),
      { etat: "rouge", id: 1, tentative: 1, artefact: 9 },
      { etat: "partiel", id: 1, tentative: 1, artefact: 9 },
      { etat: "expire", id: 1, tentative: 1 },
    ] as (Essai | null)[]) {
      expect(tour([pr({ essai: essaiDeLaPr })]).fusionner, JSON.stringify(essaiDeLaPr)).toEqual([]);
    }
  });

  it("never merges while a required check is red, running or missing, or when GitHub says it conflicts", () => {
    const rouge: Controles = { verts: false, rouges: ["e2e-public"], attente: [], vertDepuis: null };
    const attente: Controles = { verts: false, rouges: [], attente: ["check"], vertDepuis: null };
    expect(tour([pr({ controles: rouge })]).fusionner).toEqual([]);
    expect(tour([pr({ controles: attente })]).fusionner).toEqual([]);
    expect(tour([pr({ mergeable: false })]).fusionner).toEqual([]);
    // Not known yet (null): GitHub's own rules decide at the merge.
    expect(tour([pr({ mergeable: null })]).fusionner).toHaveLength(1);
  });

  it("never merges a major version, a pull request that is not npm's, or one the files refuse", () => {
    expect(tour([pr({ maj: { ok: false, raison: "une version majeure", genre: "majeure" } })]).fusionner).toEqual([]);
    const actions = tour([pr({ ecosysteme: "actions", maj: null })]);
    expect(actions.fusionner).toEqual([]);
    expect(actions.notes.join("\n")).toContain("jamais fusionnée seule");
    expect(tour([pr({ maj: null })]).fusionner).toEqual([]);
  });

  it("merges one pull request a turn, the oldest first", () => {
    const plan = tour([
      pr({ numero: 170, creee: "2026-12-14T05:00:00Z", sha: "c".repeat(40) }),
      pr({ numero: 163, creee: "2026-12-12T05:00:00Z" }),
    ]);
    expect(plan.fusionner).toEqual([{ numero: 163, sha: SHA, collecte: true, securite: false }]);
    expect(plan.notes.join("\n")).toContain("n° 170 : essai vert ; une autre fusion passe avant");
  });

  it("runs a failed trial again, in a slot, an hour after the last one, and never while another runs", () => {
    const ratee = pr({ essai: echec() });
    expect(tour([ratee]).relancer).toEqual([{ id: 77, mode: "echecs", artefact: null }]);
    // 14:00 UTC is within 100 minutes of 15:17: the slot is closed.
    const ferme = tour([ratee], { maintenant: utc("2026-12-19T14:00:00") });
    expect(ferme.relancer).toEqual([]);
    expect(ferme.notes.join("\n")).toContain("pas de créneau");
    // A collection that runs: no slot either.
    expect(tour([ratee], { collectesEnCours: 1 }).relancer).toEqual([]);
    // 18:00 UTC is open; the last trial ended at 17:30 (too soon), or at 16:30 (an hour and a half ago).
    const soir = { maintenant: utc("2026-12-19T18:00:00") };
    expect(
      tour([ratee], { ...soir, essais: { enCours: 0, derniereFin: "2026-12-19T17:30:00.000Z" } }).relancer,
    ).toEqual([]);
    expect(
      tour([ratee], { ...soir, essais: { enCours: 0, derniereFin: "2026-12-19T16:30:00.000Z" } }).relancer,
    ).toHaveLength(1);
    expect(tour([ratee], { ...soir, essais: { enCours: 1, derniereFin: null } }).relancer).toEqual([]);
  });

  it("makes whole again a trial that expired, was partial or red, deleting its artifact first, and gives up after four attempts", () => {
    expect(tour([pr({ essai: { etat: "expire", id: 77, tentative: 1 } })]).relancer).toEqual([
      { id: 77, mode: "tout", artefact: null },
    ]);
    expect(tour([pr({ essai: { etat: "partiel", id: 77, tentative: 2, artefact: 900 } })]).relancer).toEqual([
      { id: 77, mode: "tout", artefact: 900 },
    ]);
    expect(tour([pr({ essai: { etat: "rouge", id: 77, tentative: 1, artefact: 901 } })]).relancer).toEqual([
      { id: 77, mode: "tout", artefact: 901 },
    ]);
    expect(TENTATIVES_MAX).toBe(4);
    const abandon = tour([pr({ essai: echec({ tentative: 4 }) })]);
    expect(abandon.relancer).toEqual([]);
    expect(abandon.notes.join("\n")).toContain("abandonné après 4 tentatives");
    expect(tour([pr({ essai: echec({ tentative: 3 }) })]).relancer).toHaveLength(1);
  });

  it("starts nothing for a pull request that has no trial at all, and waits for one that runs", () => {
    expect(tour([pr({ essai: { etat: "absent" } })]).relancer).toEqual([]);
    expect(tour([pr({ essai: { etat: "en-cours", id: 77, tentative: 1 } })]).relancer).toEqual([]);
  });

  it("runs one trial a turn, the oldest pull request's, and none in a turn that merges", () => {
    const vieille = pr({ numero: 160, creee: "2026-12-10T05:00:00Z", sha: "d".repeat(40), essai: echec({ id: 60 }) });
    const recente = pr({ numero: 170, creee: "2026-12-14T05:00:00Z", sha: "e".repeat(40), essai: echec({ id: 70 }) });
    expect(tour([recente, vieille]).relancer).toEqual([{ id: 60, mode: "echecs", artefact: null }]);
    const avecFusion = tour([vieille, pr()]);
    expect(avecFusion.fusionner).toEqual([{ numero: 163, sha: SHA, collecte: true, securite: false }]);
    expect(avecFusion.relancer).toEqual([]);
  });

  it("runs a required check again once, when it failed at its first attempt", () => {
    const rouge: Controles = { verts: false, rouges: ["e2e-public"], attente: [], vertDepuis: null };
    const plan = tour([pr({ controles: rouge, relancesControles: [4242] })]);
    expect(plan.relancer).toEqual([{ id: 4242, mode: "echecs", artefact: null }]);
    expect(plan.fusionner).toEqual([]);
    const deja = tour([pr({ controles: rouge, relancesControles: [] })]);
    expect(deja.relancer).toEqual([]);
    expect(deja.notes.join("\n")).toContain("déjà relancé");
  });

  it("merges an update that touches nothing of the collection once its checks have been green for two hours", () => {
    expect(ATTENTE_AVANT_RATTRAPAGE_HEURES).toBe(2);
    // One that has GitHub's automatic merge on is merged here all the same (and so left out of the disarm list): the
    // merge tied to the exact head that was read is the only way to main.
    const arme = tour([pr({ maj: SANS_COLLECTE, fusionAuto: true, essai: null })]);
    expect(arme.fusionner).toEqual([{ numero: 163, sha: SHA, collecte: false, securite: false }]);
    expect(arme.desarmer).toEqual([]);
    const recent = tour([
      pr({ maj: SANS_COLLECTE, essai: null, controles: { ...verts, vertDepuis: "2026-12-19T12:00:00.000Z" } }),
    ]);
    expect(recent.fusionner).toEqual([]);
    expect(recent.notes.join("\n")).toContain("la fusion attend le tour suivant");
    // The limit, to the minute: 11:00 is two hours before 13:00.
    const limite = (fin: string) =>
      tour([pr({ maj: SANS_COLLECTE, essai: null, controles: { ...verts, vertDepuis: fin } })]).fusionner;
    expect(limite("2026-12-19T11:00:01.000Z")).toEqual([]);
    expect(limite("2026-12-19T11:00:00.000Z")).toHaveLength(1);
    // An end date that is missing is no proof of two hours: it waits, whatever else holds.
    const sansDate = tour([pr({ maj: SANS_COLLECTE, essai: null, controles: { ...verts, vertDepuis: null } })]);
    expect(sansDate.fusionner).toEqual([]);
    expect(sansDate.notes.join("\n")).toContain("date de fin illisible");
    const oublie = tour([pr({ maj: SANS_COLLECTE, essai: null })]);
    expect(oublie.fusionner).toEqual([{ numero: 163, sha: SHA, collecte: false, securite: false }]);
    // In the window of every merge, whether the day is published or not; a security update takes no wait.
    const vertes = { ...verts, vertDepuis: "2026-12-19T05:00:00.000Z" };
    const a = (heure: string, plus: Partial<PrAExaminer> = {}) =>
      tour([pr({ maj: SANS_COLLECTE, essai: null, controles: vertes, ...plus })], {
        maintenant: utc(`2026-12-19T${heure}:00`),
        jourPublie: null,
      });
    for (const heure of ["08:00", "11:59"]) {
      expect(a(heure).fusionner, heure).toEqual([]);
      expect(a(heure).notes.join("\n"), heure).toContain("la fusion attend 12:00 UTC");
      expect(a(heure, { securite: true }).fusionner, heure).toHaveLength(1);
    }
    expect(a("12:00").fusionner).toHaveLength(1);
    // Still never one that has a red check.
    const rouge: Controles = { verts: false, rouges: ["check"], attente: [], vertDepuis: null };
    expect(tour([pr({ maj: SANS_COLLECTE, essai: null, controles: rouge })]).fusionner).toEqual([]);
  });

  it("closes a pull request of Dependabot open for 60 days, of any kind, and touches nothing else of it", () => {
    expect(FERMETURE_JOURS).toBe(60);
    const vieille = pr({ numero: 99, creee: "2026-10-19T05:00:00Z", ecosysteme: "actions", maj: null, essai: null });
    const plan = tour([
      vieille,
      pr({ numero: 100, creee: "2026-10-18T05:00:00Z", maj: { ok: false, raison: "une version majeure" } }),
    ]);
    expect(plan.fermer.map((f) => f.numero).sort((a, b) => a - b)).toEqual([99, 100]);
    const presque = tour([
      pr({ numero: 98, creee: "2026-10-21T05:00:00Z", ecosysteme: "actions", maj: null, essai: null }),
    ]);
    expect(presque.fermer).toEqual([]);
    expect(plan.fusionner).toEqual([]);
  });

  it("keeps its notes to numbers and states: never a title, a text or a branch name", () => {
    const plan = tour([pr(), pr({ numero: 99, creee: "2026-10-19T05:00:00Z", ecosysteme: "actions", maj: null })]);
    for (const note of plan.notes) expect(note).toMatch(/^n° \d+ : /);
  });

  it("turns the automatic merge off for every pull request that has it on, whatever the plan thinks of it, and says it", () => {
    // Armed from the names that the pull request announces, while the lock file shows a package of the collection.
    for (const maintenant of ["2026-12-19T13:00:00", "2026-12-19T08:00:00", "2026-12-20T03:00:00"]) {
      const plan = tour([pr({ fusionAuto: true, essai: { etat: "absent" } })], { maintenant: utc(maintenant) });
      expect(plan.desarmer, maintenant).toEqual([163]);
      expect(plan.notes.join("\n")).toContain("n° 163 : la fusion automatique de GitHub est retirée");
    }
    // With a red check, a conflict or a waiting check: the merge is not GitHub's to make.
    const rouge: Controles = { verts: false, rouges: ["check"], attente: [], vertDepuis: null };
    expect(tour([pr({ fusionAuto: true, controles: rouge })]).desarmer).toEqual([163]);
    expect(tour([pr({ fusionAuto: true, mergeable: false })]).desarmer).toEqual([163]);
    // One that this plan refuses (a major, a file that is not a dependency file) is turned off too.
    const majeure = { ok: false, raison: "une version majeure", genre: "majeure" } as const;
    expect(tour([pr({ fusionAuto: true, maj: majeure, essai: null })]).desarmer).toEqual([163]);
    // One that touches nothing of the collection, whose checks have not been green for two hours: it waits, unarmed.
    const recent = { ...verts, vertDepuis: "2026-12-19T12:00:00.000Z" };
    expect(tour([pr({ fusionAuto: true, maj: SANS_COLLECTE, essai: null, controles: recent })]).desarmer).toEqual([
      163,
    ]);
    // One that could not be read (a failed call proves nothing, and the merge must not be left on for that), one of
    // another ecosystem, one that is about to be closed, one that was never examined.
    expect(tour([pr({ fusionAuto: true, maj: { ok: false, raison: "illisible" }, essai: null })]).desarmer).toEqual([
      163,
    ]);
    expect(tour([pr({ fusionAuto: true, ecosysteme: "actions", maj: null, essai: null })]).desarmer).toEqual([163]);
    expect(tour([pr({ fusionAuto: true, maj: null, essai: null })]).desarmer).toEqual([163]);
    const vieille = tour([pr({ fusionAuto: true, creee: "2026-10-01T05:00:00Z", maj: null, essai: null })]);
    expect(vieille.fermer.map((f) => f.numero)).toEqual([163]);
    expect(vieille.desarmer).toEqual([163]);
    // Not one that is not armed.
    expect(tour([pr({ fusionAuto: false })]).desarmer).toEqual([]);
    expect(tour([pr({ fusionAuto: false, maj: SANS_COLLECTE, essai: null, controles: recent })]).desarmer).toEqual([]);
  });

  it("puts every armed pull request in the disarm list or in the merge list, never in neither, never in both", () => {
    const majeure = { ok: false, raison: "une version majeure", genre: "majeure" } as const;
    const rouge: Controles = { verts: false, rouges: ["check"], attente: [], vertDepuis: null };
    const attente: Controles = { verts: false, rouges: [], attente: ["check"], vertDepuis: null };
    const recent = { ...verts, vertDepuis: "2026-12-19T12:00:00.000Z" };
    const sansDate = { ...verts, vertDepuis: null };
    let cas = 0;
    for (const maintenant of [
      "2026-12-19T13:00:00",
      "2026-12-19T08:00:00",
      "2026-12-20T00:30:00",
      "2026-12-20T01:30:00",
    ]) {
      for (const creee of ["2026-12-12T05:00:00Z", "2026-10-01T05:00:00Z"]) {
        for (const ecosysteme of ["npm", "actions", "autre"] as const) {
          for (const maj of [COLLECTE, SANS_COLLECTE, majeure, { ok: false, raison: "illisible" }, null] as const) {
            for (const controles of [verts, rouge, attente, recent, sansDate]) {
              for (const essai of [
                { etat: "vert", id: 77, tentative: 1, artefact: 900 },
                { etat: "absent" },
                { etat: "illisible", id: 77, tentative: 1, artefact: 900 },
                null,
              ] as const) {
                const plan = tour([pr({ fusionAuto: true, creee, ecosysteme, maj, controles, essai })], {
                  maintenant: utc(maintenant),
                });
                const desarmee = plan.desarmer.includes(163);
                const fusionnee = plan.fusionner.some((f) => f.numero === 163);
                expect(
                  [desarmee, fusionnee].filter(Boolean),
                  JSON.stringify({ maintenant, creee, ecosysteme, maj, essai }),
                ).toHaveLength(1);
                cas += 1;
              }
            }
          }
        }
      }
    }
    expect(cas).toBe(4 * 2 * 3 * 5 * 5 * 4);
  });

  it("never turns the automatic merge off for the pull request that it merges itself in the same turn", () => {
    // The two jobs run side by side: one would find the pull request merged by the other.
    const plan = tour([pr({ fusionAuto: true })]);
    expect(plan.fusionner).toEqual([{ numero: 163, sha: SHA, collecte: true, securite: false }]);
    expect(plan.desarmer).toEqual([]);
    expect(plan.notes.join("\n")).not.toContain("retirée");
    // The same pull request one hour before the window: held back, so disarmed, and not merged.
    const tot = tour([pr({ fusionAuto: true })], { maintenant: utc("2026-12-19T11:00:00") });
    expect(tot.fusionner).toEqual([]);
    expect(tot.desarmer).toEqual([163]);
    // Two armed pull requests: the one that is merged keeps the number out of the list, the other is disarmed.
    const deux = tour([pr({ fusionAuto: true }), pr({ numero: 170, creee: "2026-12-13T05:00:00Z", fusionAuto: true })]);
    expect(deux.fusionner.map((f) => f.numero)).toEqual([163]);
    expect(deux.desarmer).toEqual([170]);
    // No number is ever in both lists.
    for (const maintenant of ["2026-12-19T13:00:00", "2026-12-19T08:00:00", "2026-12-20T00:30:00"]) {
      const p = tour(
        [pr({ fusionAuto: true }), pr({ numero: 171, fusionAuto: true, maj: SANS_COLLECTE, essai: null })],
        { maintenant: utc(maintenant) },
      );
      for (const n of p.desarmer)
        expect(
          p.fusionner.map((f) => f.numero),
          maintenant,
        ).not.toContain(n);
    }
  });

  it("neither merges nor runs again a trial that is older than main, and says what brings a current one", () => {
    const perime: Essai = { etat: "perime", id: 77, tentative: 1 };
    const plan = tour([pr({ essai: perime })]);
    expect(plan.fusionner).toEqual([]);
    expect(plan.relancer).toEqual([]);
    expect(plan.desarmer).toEqual([]);
    const note = plan.notes.join("\n");
    expect(note).toContain("n° 163 : l'essai est plus ancien que le dernier changement de ce que la collecte utilise");
    expect(note).toContain("le refaire ne change rien");
    expect(note).toContain("sinon la PR est fermée à 60 jours");
    // At any hour, in the window or out of it, and an armed one is disarmed all the same.
    for (const maintenant of ["2026-12-19T13:00:00", "2026-12-19T08:00:00", "2026-12-20T00:30:00"]) {
      expect(tour([pr({ essai: perime })], { maintenant: utc(maintenant) }).fusionner, maintenant).toEqual([]);
    }
    expect(tour([pr({ essai: perime, fusionAuto: true })]).desarmer).toEqual([163]);
    // The one that is current, in the same turn, is merged.
    const deux = tour([pr({ essai: perime }), pr({ numero: 170, creee: "2026-12-13T05:00:00Z" })]);
    expect(deux.fusionner.map((f) => f.numero)).toEqual([170]);
  });

  it("marks a merge that touches the collection, so that the job that merges reads the hour again", () => {
    expect(tour([pr()]).fusionner).toEqual([{ numero: 163, sha: SHA, collecte: true, securite: false }]);
    const oublie = tour([pr({ maj: SANS_COLLECTE, essai: null })]);
    expect(oublie.fusionner).toEqual([{ numero: 163, sha: SHA, collecte: false, securite: false }]);
  });

  it("merges what touches the collection only once its checks have been green for two hours, as the others do", () => {
    const limite = (fin: string | null) => tour([pr({ controles: { ...verts, vertDepuis: fin } })]);
    // The limit, to the minute: 11:00 is two hours before 13:00.
    expect(limite("2026-12-19T11:00:01.000Z").fusionner).toEqual([]);
    expect(limite("2026-12-19T11:00:00.000Z").fusionner).toEqual([
      { numero: 163, sha: SHA, collecte: true, securite: false },
    ]);
    const recent = limite("2026-12-19T12:00:00.000Z");
    expect(recent.fusionner).toEqual([]);
    expect(recent.notes.join("\n")).toContain(
      "n° 163 : essai vert ; contrôles verts depuis moins de deux heures ou date de fin illisible : la fusion attend le tour suivant",
    );
    // A date that is missing is no proof of two hours, and a trial that is green does not change that.
    expect(limite(null).fusionner).toEqual([]);
    // Held, the pull request is still not left armed.
    expect(
      tour([pr({ fusionAuto: true, controles: { ...verts, vertDepuis: "2026-12-19T12:30:00.000Z" } })]).desarmer,
    ).toEqual([163]);
  });

  it("treats a report that does not say « collecte: false » as one that touches the collection", () => {
    // Plain rules only for a report that says it plainly; anything else follows the rules of the collection.
    const sansLeChamp = { ok: true, genre: "corrective" } as unknown as PrAExaminer["maj"];
    for (const maj of [sansLeChamp, { ok: true, genre: "corrective", collecte: undefined } as never]) {
      const dehors = tour([pr({ maj, essai: null })], { maintenant: utc("2026-12-19T08:00:00") });
      expect(dehors.fusionner).toEqual([]);
      expect(tour([pr({ maj, essai: null })]).fusionner).toEqual([]);
      expect(tour([pr({ maj, essai: null })]).notes.join("\n")).toContain("aucun essai de la collecte");
      // With a trial that is green, in the window: merged, and marked, so that the job reads the hour again.
      expect(tour([pr({ maj })]).fusionner).toEqual([{ numero: 163, sha: SHA, collecte: true, securite: false }]);
    }
  });

  it("holds the merges that touch nothing of the collection while an update of it has a trial that runs or is green since less than two days", () => {
    expect(ESSAI_RETENU_HEURES).toBe(48);
    // The update that the pause between two merges makes wait still holds the others when the pause ends: the pause, a
    // turn of the workflow, and the hours that are closed to what the collection runs on.
    const heuresFermees = (DEBUT_DE_LA_FENETRE_MINUTES - FIN_DE_LA_FENETRE_MINUTES) / 60;
    expect(ESSAI_RETENU_HEURES).toBeGreaterThan(PAUSE_ENTRE_FUSIONS_HEURES + 6 + heuresFermees);
    const essaiVert = (fin: string | null | undefined): Essai =>
      ({ etat: "vert", id: 70, tentative: 1, artefact: 900, fin }) as Essai;
    const simple = (extra: Partial<PrAExaminer> = {}) =>
      pr({
        numero: 160,
        creee: "2026-12-10T05:00:00Z",
        sha: "d".repeat(40),
        maj: SANS_COLLECTE,
        essai: null,
        controles: { ...verts, vertDepuis: "2026-12-19T05:00:00.000Z" },
        ...extra,
      });
    const laCollecte = (extra: Partial<PrAExaminer> = {}) =>
      pr({
        numero: 170,
        creee: "2026-12-14T05:00:00Z",
        sha: "e".repeat(40),
        essai: essaiVert("2026-12-19T09:00:00.000Z"),
        ...extra,
      });
    // The older plain one would merge first and make the trial of the other older than main: it waits, the other merges.
    const vert = tour([simple(), laCollecte()]);
    expect(vert.fusionner).toEqual([{ numero: 170, sha: "e".repeat(40), collecte: true, securite: false }]);
    expect(vert.notes.join("\n")).toContain(
      "n° 160 : une mise à jour de ce que la collecte utilise a un essai en cours, ou vert depuis moins de deux jours : cette fusion attend qu'elle soit passée",
    );
    // A security update waits for nobody: it merges first, the update of the collection follows at the next turn.
    const securite = tour([simple({ securite: true }), laCollecte()]);
    expect(securite.fusionner).toEqual([{ numero: 160, sha: "d".repeat(40), collecte: false, securite: true }]);
    expect(securite.notes.join("\n")).not.toContain("cette fusion attend qu'elle soit passée");
    // Only a security update that is said so: another value, or none, is an ordinary update.
    for (const valeur of [false, undefined, null, "true", 1] as unknown[]) {
      const plan = tour([simple({ securite: valeur as boolean }), laCollecte()]);
      expect(
        plan.fusionner.map((f) => f.numero),
        String(valeur),
      ).toEqual([170]);
    }
    // A trial that is green holds for two days after its end, to the second; an older one, or one whose end is not known,
    // holds nothing back (it missed its window, or proves nothing).
    const limite = (fin: string | null | undefined) =>
      tour([simple(), laCollecte({ essai: essaiVert(fin) })]).fusionner.map((f) => f.numero);
    expect(limite("2026-12-17T13:00:01.000Z")).toEqual([170]);
    expect(limite("2026-12-17T13:00:00.000Z")).toEqual([160]);
    expect(limite("2026-12-10T09:00:00.000Z")).toEqual([160]);
    for (const inconnue of [null, undefined, "", "pas une date"])
      expect(limite(inconnue), String(inconnue)).toEqual([160]);
    // A trial that still runs holds whatever its age: it has not ended.
    expect(
      tour([simple(), laCollecte({ essai: { etat: "en-cours", id: 70, tentative: 1 } })], {
        maintenant: utc("2026-12-19T08:00:00"),
      }).fusionner,
    ).toEqual([]);
    // A trial that runs: nobody merges, the plain one waits as well (and outside the window like every one).
    for (const maintenant of ["2026-12-19T13:00:00", "2026-12-19T08:00:00"]) {
      const enCours = tour([simple(), laCollecte({ essai: { etat: "en-cours", id: 70, tentative: 1 } })], {
        maintenant: utc(maintenant),
      });
      expect(enCours.fusionner, maintenant).toEqual([]);
      expect(enCours.notes.join("\n")).toContain(
        maintenant.includes("T13")
          ? "n° 160 : une mise à jour de ce que la collecte utilise a un essai"
          : "n° 160 : contrôles verts ; la fusion attend 12:00 UTC",
      );
    }
    // Outside the window the green trial still holds the plain one: it is the next merge of main.
    expect(tour([simple(), laCollecte()], { maintenant: utc("2026-12-19T08:00:00") }).fusionner).toEqual([]);
    // Nothing to hold for: no trial, an old one, one that failed or is red, a pull request that is not ready or not eligible.
    const sansRetenue: Partial<PrAExaminer>[] = [
      { essai: { etat: "absent" } },
      { essai: null },
      { essai: { etat: "perime", id: 70, tentative: 1 } },
      { essai: echec({ id: 70 }) },
      { essai: { etat: "rouge", id: 70, tentative: 1, artefact: 9 } },
      { essai: { etat: "illisible", id: 70, tentative: 1, artefact: 9 } },
      { controles: { verts: false, rouges: ["check"], attente: [], vertDepuis: null } },
      { controles: { verts: false, rouges: [], attente: ["check"], vertDepuis: null } },
      { mergeable: false },
      { maj: { ok: false, raison: "une version majeure", genre: "majeure" } },
      { maj: null },
      { ecosysteme: "actions", maj: null },
      { creee: "2026-10-01T05:00:00Z" }, // 60 days: closed this turn
    ];
    for (const extra of sansRetenue) {
      const plan = tour([simple(), laCollecte(extra)]);
      expect(
        plan.fusionner.map((f) => f.numero),
        JSON.stringify(extra),
      ).toEqual([160]);
    }
    // Two plain ones and no collection: the older one first, as before.
    expect(
      tour([simple(), simple({ numero: 161, creee: "2026-12-11T05:00:00Z", sha: "f".repeat(40) })]).fusionner.map(
        (f) => f.numero,
      ),
    ).toEqual([160]);
  });

  it("waits a day after the latest merge of Dependabot, and merges nothing when that merge cannot be read", () => {
    expect(PAUSE_ENTRE_FUSIONS_HEURES).toBe(24);
    const plain = pr({ maj: SANS_COLLECTE, essai: null });
    const avec = (derniereFusion: unknown) => ({ derniereFusion }) as unknown as Partial<Parameters<typeof decider>[0]>;
    for (const cas of [plain, pr()]) {
      // 13:00 now: the limit is 13:00 the day before, to the second.
      expect(tour([cas], avec({ lue: true, le: "2026-12-18T13:00:00.000Z" })).fusionner).toHaveLength(1);
      expect(tour([cas], avec({ lue: true, le: "2026-12-18T13:00:01.000Z" })).fusionner).toEqual([]);
      expect(tour([cas], avec({ lue: true, le: "2026-12-19T12:59:00.000Z" })).fusionner).toEqual([]);
      expect(tour([cas], avec({ lue: true, le: null })).fusionner).toHaveLength(1);
      expect(tour([cas], avec({ lue: true, le: "2026-12-17T13:00:00.000Z" })).fusionner).toHaveLength(1);
      // Read nothing, or a date that is no date, or a field that is missing: never a merge.
      for (const illisible of [
        { lue: false, le: null },
        { lue: true, le: "pas une date" },
        { lue: true, le: "" },
        { lue: undefined, le: null },
        undefined,
        null,
      ]) {
        const plan = tour([cas], avec(illisible));
        expect(plan.fusionner, JSON.stringify(illisible)).toEqual([]);
        expect(plan.notes.join("\n")).toContain(
          "la date de la dernière fusion de Dependabot ne se lit pas : aucune fusion",
        );
      }
    }
    // The note says why and for how long, with the number of the pull request, and nothing else.
    const note = tour([plain], avec({ lue: true, le: "2026-12-19T09:00:00.000Z" })).notes.join("\n");
    expect(note).toContain(
      "n° 163 : la dernière fusion de Dependabot date de moins de 24 heures : la fusion attend (une mise en production par jour)",
    );
    const noteCollecte = tour([pr()], avec({ lue: true, le: "2026-12-19T09:00:00.000Z" })).notes.join("\n");
    expect(noteCollecte).toContain("n° 163 : essai vert ; la dernière fusion de Dependabot date de moins de 24 heures");
    // A merge that is held is not one: nothing is turned off for that, an armed pull request is disarmed.
    const armee = tour([pr({ fusionAuto: true })], avec({ lue: true, le: "2026-12-19T09:00:00.000Z" }));
    expect(armee.fusionner).toEqual([]);
    expect(armee.desarmer).toEqual([163]);
    // Nothing is held back that is not a merge: a trial to run again, a pull request to close.
    const ratee = tour([pr({ essai: echec() })], avec({ lue: true, le: "2026-12-19T09:00:00.000Z" }));
    expect(ratee.relancer).toEqual([{ id: 77, mode: "echecs", artefact: null }]);
    const vieille = tour(
      [pr({ creee: "2026-10-01T05:00:00Z", maj: null, essai: null })],
      avec({ lue: false, le: null }),
    );
    expect(vieille.fermer).toHaveLength(1);
  });

  it("merges a security update without waiting for a day since the last merge, and says that it is one", () => {
    const avec = (derniereFusion: unknown) => ({ derniereFusion }) as unknown as Partial<Parameters<typeof decider>[0]>;
    const attentes = [
      { lue: true, le: "2026-12-19T12:59:00.000Z" },
      { lue: false, le: null },
    ];
    for (const [extra, collecte] of [
      [{ maj: SANS_COLLECTE, essai: null }, false],
      [{}, true],
    ] as const) {
      for (const attente of attentes) {
        // Ready but for the pause: only a value that is exactly « true » is a security update.
        expect(tour([pr({ ...extra, securite: true })], avec(attente)).fusionner).toEqual([
          { numero: 163, sha: SHA, collecte, securite: true },
        ]);
        for (const valeur of [false, undefined, null, "true", 1] as unknown[]) {
          expect(
            tour([pr({ ...extra, securite: valeur as boolean })], avec(attente)).fusionner,
            String(valeur),
          ).toEqual([]);
        }
      }
      // Everything else still holds it: its checks, green for two hours…
      const tot = { verts: true, rouges: [], attente: [], vertDepuis: "2026-12-19T12:30:00.000Z" };
      expect(tour([pr({ ...extra, securite: true, controles: tot })], avec(attentes[0])).fusionner).toEqual([]);
    }
    // … and, for what the collection runs on, its trial and the window.
    expect(tour([pr({ securite: true, essai: { etat: "absent" } })]).fusionner).toEqual([]);
    expect(tour([pr({ securite: true })], { maintenant: utc("2026-12-19T08:00:00") }).fusionner).toEqual([]);
  });

  it("holds an update whose report could not be downloaded, without a trial made again, and keeps its artifact", () => {
    const illisible = pr({ essai: { etat: "illisible", id: 77, tentative: 1, artefact: 900 } });
    for (const maintenant of ["2026-12-19T13:00:00", "2026-12-19T18:00:00"]) {
      const plan = tour([illisible], { maintenant: utc(maintenant) });
      expect(plan.fusionner).toEqual([]);
      expect(plan.relancer).toEqual([]);
      expect(plan.notes.join("\n")).toContain("nouvelle lecture au prochain tour");
    }
  });

  it("runs again only what failed, and deletes the artifact that an attempt already uploaded", () => {
    const ratee = pr({ essai: echec({ artefact: 900 }) });
    expect(tour([ratee]).relancer).toEqual([{ id: 77, mode: "echecs", artefact: 900 }]);
    expect(tour([pr({ essai: echec() })]).relancer).toEqual([{ id: 77, mode: "echecs", artefact: null }]);
  });

  it("closes nothing on a creation date that is missing or unreadable, and says so", () => {
    for (const creee of ["", "pas une date", undefined as unknown as string]) {
      const plan = tour([pr({ creee, ecosysteme: "actions", maj: null, essai: null })]);
      expect(plan.fermer, String(creee)).toEqual([]);
      expect(plan.notes.join("\n")).toContain("n° 163 : date de création illisible : rien n'est fermé");
    }
    // A date in the future closes nothing either.
    expect(tour([pr({ creee: "2027-01-01T00:00:00Z", ecosysteme: "actions", maj: null, essai: null })]).fermer).toEqual(
      [],
    );
    // Every other pull request is judged on its own date.
    const plan = tour([
      pr({ numero: 1, creee: "", ecosysteme: "actions", maj: null, essai: null }),
      pr({ numero: 2, creee: "2026-10-01T00:00:00Z", ecosysteme: "actions", maj: null, essai: null }),
    ]);
    expect(plan.fermer).toEqual([{ numero: 2, jours: 79 }]);
  });

  it("passes on what could not be read, and how many pull requests were read, to the summary", () => {
    const plan = tour([], {
      avertissements: ["le jour publié ne se lit pas (HTTP 500 sur x) : aucune fusion qui touche la collecte"],
      lues: { ouvertes: 7, dependabot: 0 },
    });
    expect(plan.notes).toEqual([
      "le jour publié ne se lit pas (HTTP 500 sur x) : aucune fusion qui touche la collecte",
    ]);
    expect(plan.lues).toEqual({ ouvertes: 7, dependabot: 0 });
    expect(tour([]).lues).toBeNull();
  });
});

describe("the turn that gathers the facts, from a made-up GitHub", () => {
  const DEPOT = "exemple/depot";
  const BASE = "b".repeat(40);
  const SHA2 = "c".repeat(40);
  const depotComplet = (chemin: string) => `repos/${DEPOT}/${chemin}`;
  const MAINTENANT = utc("2026-12-19T13:00:00");

  /** The package that the pull request changes, at its two versions: the lock file and the manifest follow from it. */
  const lockEtManifeste = (paquet: { nom: string; avant: string; apres: string }, avant: boolean) => {
    const version = avant ? paquet.avant : paquet.apres;
    return {
      verrou: verrou({ [`node_modules/${paquet.nom}`]: entree(version), "node_modules/autre": entree("16.5.2") }),
      manifeste: manifeste({ [paquet.nom]: version }),
    };
  };
  const modifies = (...noms: string[]) => noms.map((filename) => ({ filename, status: "modified" }));

  const unePr = (extra: Record<string, unknown> = {}, sha = SHA) => ({
    number: 163,
    // Words of third parties, which nothing reads: a pull request that says what it is does not make it so.
    title: "Bump outil: a security update for GHSA-2345-cfgh-jmpq",
    body: "Vulnerabilities fixed: GHSA-2345-cfgh-jmpq. This is a security update.",
    labels: [{ name: "security" }],
    user: { login: "dependabot[bot]", type: "Bot" },
    base: { ref: "main" },
    head: { sha, ref: "dependabot/npm_and_yarn/collecte-abc123", repo: { full_name: DEPOT } },
    created_at: "2026-12-12T05:00:00Z",
    auto_merge: null,
    ...extra,
  });
  type Scenario = {
    pulls: Record<string, unknown>[];
    /** The files that GitHub's comparison of the pull request lists. */
    fichiers: Record<string, unknown>[];
    /** A call whose path holds one of these words fails with this HTTP status. */
    echecs: Record<string, number>;
    /** A call whose path holds one of these words answers a text that is no JSON. */
    invalide: readonly string[];
    /** The state of the published day: its date, or the HTTP status of the failed read. */
    etat: string | number;
    conclusion: string;
    /** The commits that GitHub lists for a pull request, by its number (the bot's own, signed, by default). */
    commits: Record<number, unknown>;
    /** The runs of collecte.yml of each status that has not ended, other than the trials' (by status). */
    collectes: Record<string, Record<string, unknown>[]>;
    /** The latest commit of main that touched each path of the collection: its date, or null when none did. */
    changements: Record<string, string | null>;
    /** How many other trials, of other commits, ended after the one of the pull request (newest first in the list). */
    autresEssais: number;
    /** The closed pull requests, the most recently updated first. */
    fermees: Record<string, unknown>[];
    /** The package that the pull request changes. */
    paquet: { nom: string; avant: string; apres: string };
    /** The advisories of GitHub's database by the `affects` value that is asked for (none for the others). */
    avis: Record<string, unknown>[] | Record<string, Record<string, unknown>[]>;
  };
  const scenario = (extra: Partial<Scenario> = {}): Scenario => ({
    pulls: [unePr()],
    fichiers: modifies("package.json", "package-lock.json"),
    echecs: {},
    invalide: [],
    etat: "2026-12-19",
    conclusion: "success",
    commits: {},
    collectes: {},
    changements: {},
    autresEssais: 0,
    // This repository has closed pull requests: an empty page is never read as « none ».
    fermees: [
      {
        number: 1,
        user: { login: "quelquun", type: "User" },
        base: { ref: "main" },
        merged_at: "2026-12-01T10:00:00Z",
        updated_at: "2026-12-01T10:00:00Z",
      },
    ],
    paquet: { nom: "hyparquet", avant: "1.34.2", apres: "1.35.0" },
    avis: {},
    ...extra,
  });
  const commitDeDependabot = (sha: string, extra: Record<string, unknown> = {}) => ({
    sha,
    // As GitHub gives the bot's own commits: written by the bot, committed by GitHub's web service, signed by it.
    author: { login: "dependabot[bot]", type: "Bot" },
    committer: { login: "web-flow", type: "User" },
    commit: { verification: { verified: true, reason: "valid" } },
    ...extra,
  });

  /** A GitHub that answers from the scenario, and writes down every path asked. */
  const fauxGithub = (s: Scenario) => {
    const appels: string[] = [];
    const api = async (chemin: string, options: { brut?: boolean } = {}): Promise<unknown> => {
      appels.push(chemin);
      const url = new URL(`https://exemple.invalid/${chemin}`);
      const p = url.pathname.replace(/^\//, "");
      for (const [mot, statut] of Object.entries(s.echecs))
        if (chemin.includes(mot)) throw new ErreurApi(statut, chemin);
      if (s.invalide.some((mot) => chemin.includes(mot))) return "{ ceci n'est pas du JSON";
      const page = Number(url.searchParams.get("page") ?? "1");
      if (p === depotComplet("pulls")) {
        const liste = url.searchParams.get("state") === "closed" ? s.fermees : s.pulls;
        return liste.slice((page - 1) * 100, page * 100);
      }
      if (/\/pulls\/\d+$/.test(p)) return { mergeable: true };
      if (/\/pulls\/\d+\/commits$/.test(p)) {
        const numero = Number(/\/pulls\/(\d+)\/commits$/.exec(p)?.[1]);
        const tete = (s.pulls.find((x) => x["number"] === numero) as { head: { sha: string } } | undefined)?.head.sha;
        const liste = (s.commits[numero] ?? [commitDeDependabot(tete ?? SHA)]) as unknown[];
        return Array.isArray(liste) ? liste.slice((page - 1) * 100, page * 100) : liste;
      }
      if (p === depotComplet("commits")) {
        // The latest commit of main that touched a path: an old one, unless the scenario says another date (or none).
        const chemin = url.searchParams.get("path") ?? "";
        const date = chemin in s.changements ? s.changements[chemin] : "2026-12-18T10:00:00Z";
        return date === null || date === undefined ? [] : [{ commit: { committer: { date } } }];
      }
      if (p.startsWith(depotComplet("compare/"))) return { merge_base_commit: { sha: BASE }, files: s.fichiers };
      if (p === depotComplet("contents/etat.json")) {
        if (typeof s.etat === "number") throw new ErreurApi(s.etat, chemin);
        return { content: Buffer.from(JSON.stringify({ date: s.etat })).toString("base64") };
      }
      if (p === depotComplet("contents/package.json") || p === depotComplet("contents/package-lock.json")) {
        expect(options.brut).toBe(true);
        const lu = lockEtManifeste(s.paquet, url.searchParams.get("ref") === BASE);
        return JSON.stringify(p.endsWith("package.json") ? lu.manifeste : lu.verrou);
      }
      if (p === "advisories") {
        expect(url.searchParams.get("ecosystem")).toBe("npm");
        const cle = url.searchParams.get("affects") ?? "";
        return Array.isArray(s.avis) ? s.avis : (s.avis[cle] ?? []);
      }
      if (/\/commits\/[0-9a-f]{40}\/check-runs$/.test(p)) return { check_runs: TOUS_VERTS };
      if (p === depotComplet("actions/runs")) return { workflow_runs: [] };
      if (p === depotComplet("actions/workflows/collecte.yml/runs")) {
        if (url.searchParams.get("event") === "pull_request") {
          const duJour = {
            id: 77,
            run_attempt: 1,
            status: "completed",
            conclusion: s.conclusion,
            head_sha: SHA,
            head_repository: { full_name: DEPOT },
            created_at: "2026-12-19T09:00:00Z",
            updated_at: "2026-12-19T11:00:00Z",
          };
          const autres = Array.from({ length: s.autresEssais }, (_, i) => ({
            id: 1000 + i,
            run_attempt: 1,
            status: "completed",
            conclusion: "success",
            head_sha: (i + 1).toString(16).padStart(40, "e"),
            head_repository: { full_name: DEPOT },
            created_at: "2026-12-19T09:30:00Z",
            updated_at: "2026-12-19T11:30:00Z",
          }));
          // Newest first, as GitHub gives them; `head_sha` keeps the runs of that commit alone; a hundred a page.
          const sha = url.searchParams.get("head_sha");
          const tous = [...autres, duJour].filter((r) => sha === null || r.head_sha === sha);
          return { workflow_runs: tous.slice((page - 1) * 100, page * 100) };
        }
        // The runs that have not ended, by status, and none that has (a finished one is never asked for).
        const statut = url.searchParams.get("status");
        const liste = statut === null ? [] : (s.collectes[statut] ?? []);
        return { workflow_runs: liste.slice((page - 1) * 100, page * 100) };
      }
      if (p === depotComplet("actions/runs/77/jobs")) return { jobs: TRAVAUX_VERTS };
      if (p === depotComplet("actions/runs/77/artifacts")) {
        return { artifacts: [{ id: 900, name: "collecte", expired: false }] };
      }
      throw new ErreurApi(404, chemin);
    };
    return { api, appels };
  };
  const lire = () => ({ rapport: rapport(BONNES_GARDES), resume: "## Collecte (essai)\n" });
  const recueillirAvec = (s: Scenario, lireArtefact: (numeroDeRun: number) => unknown = lire) => {
    const { api, appels } = fauxGithub(s);
    return {
      appels,
      lu: recueillir({ api, lireArtefact: lireArtefact as typeof lire, maintenant: MAINTENANT, depot: DEPOT }),
    };
  };

  it("reads a Dependabot update of the collection, its checks and its trial, and the plan merges it", async () => {
    const { lu, appels } = recueillirAvec(scenario());
    const donnees = await lu;
    expect(donnees.jourPublie).toBe("2026-12-19");
    expect(donnees.collectesEnCours).toBe(0);
    expect(donnees.essais).toEqual({ enCours: 0, derniereFin: "2026-12-19T11:00:00.000Z" });
    expect(donnees.lues).toEqual({ ouvertes: 1, dependabot: 1 });
    expect(donnees.avertissements).toEqual([]);
    expect(donnees.prs).toHaveLength(1);
    expect(donnees.prs[0]).toMatchObject({
      numero: 163,
      ecosysteme: "npm",
      maj: { ok: true, genre: "mineure", collecte: true },
      essai: { etat: "vert", id: 77 },
    });
    expect(decider(donnees).fusionner).toEqual([{ numero: 163, sha: SHA, collecte: true, securite: false }]);
    // The two sides of the change are read at the merge base and at the head, raw; the files come from the comparison,
    // pinned to the commit, never from the pull request's own list.
    expect(appels).toContain(depotComplet(`contents/package-lock.json?ref=${BASE}`));
    expect(appels).toContain(depotComplet(`contents/package-lock.json?ref=${SHA}`));
    expect(appels).toContain(depotComplet(`compare/main...${SHA}?per_page=100`));
    expect(appels.some((a) => /\/pulls\/\d+\/files/.test(a))).toBe(false);
  });

  it("ignores a pull request that is not Dependabot's, not into main, or from another repository, and counts them", async () => {
    const autres = [
      unePr({ number: 1, user: { login: "quelquun", type: "User" } }),
      unePr({ number: 2, user: { login: "dependabot[bot]", type: "User" } }),
      unePr({ number: 3, base: { ref: "donnees" } }),
      unePr({ number: 4, head: { sha: SHA, ref: "x", repo: { full_name: "autre/depot" } } }),
      unePr({ number: 5, head: { sha: SHA, ref: "x", repo: null } }),
    ];
    const donnees = await recueillirAvec(scenario({ pulls: autres })).lu;
    expect(donnees.prs).toEqual([]);
    // Five were read, none is Dependabot's: a renamed field would look just the same, and the count says it.
    expect(donnees.lues).toEqual({ ouvertes: 5, dependabot: 0 });
  });

  it("reads nothing of the files of an update of GitHub Actions, and says the trial is absent when there is none", async () => {
    const { lu, appels } = recueillirAvec(
      scenario({
        pulls: [
          unePr({
            number: 9,
            head: { sha: SHA, ref: "dependabot/github_actions/actions-abc", repo: { full_name: DEPOT } },
          }),
        ],
      }),
    );
    const donnees = await lu;
    expect(donnees.prs[0]).toMatchObject({ ecosysteme: "actions", maj: null, essai: null });
    expect(appels.some((a) => a.includes("/files") || a.includes("compare/"))).toBe(false);
  });

  it("refuses an update that changes another file, without reading its lock file", async () => {
    const { lu, appels } = recueillirAvec(
      scenario({ fichiers: modifies("package.json", "package-lock.json", "app/page.tsx") }),
    );
    const donnees = await lu;
    expect(donnees.prs[0]?.maj).toMatchObject({ ok: false });
    expect(appels.some((a) => a.includes("contents/package-lock.json"))).toBe(false);
    expect(decider(donnees).fusionner).toEqual([]);
  });

  it("refuses a file that is added, removed or renamed, and a comparison that may be cut short", async () => {
    for (const fichiers of [
      [
        { filename: "package.json", status: "modified" },
        { filename: "package-lock.json", status: "added" },
      ],
      [
        { filename: "package.json", status: "modified" },
        { filename: "package-lock.json", status: "removed" },
      ],
      [
        { filename: "package.json", status: "modified" },
        { filename: "package-lock.json", status: "renamed", previous_filename: "vendor/x.json" },
      ],
      modifies(...Array.from({ length: 100 }, (_, i) => (i === 0 ? "package.json" : "package-lock.json"))),
    ]) {
      const donnees = await recueillirAvec(scenario({ fichiers })).lu;
      expect(donnees.prs[0]?.maj, JSON.stringify(fichiers).slice(0, 80)).toMatchObject({ ok: false });
    }
  });

  it("holds a pull request that cannot be read, and goes on with the others", async () => {
    const deux = [unePr({ number: 163 }, SHA), unePr({ number: 164, created_at: "2026-12-13T05:00:00Z" }, SHA2)];
    for (const [mot, panne] of [
      [`package-lock.json?ref=${SHA}`, { echecs: { [`package-lock.json?ref=${SHA}`]: 404 } }],
      [`package.json?ref=${SHA}`, { invalide: [`contents/package.json?ref=${SHA}`] }],
      ["compare", { echecs: { [`compare/main...${SHA}`]: 500 } }],
      ["pulls/163", { echecs: { "pulls/163": 502 } }],
      ["check-runs", { echecs: { [`commits/${SHA}/check-runs`]: 500 } }],
    ] as const) {
      const donnees = await recueillirAvec(scenario({ pulls: deux, ...panne })).lu;
      const [cassee, bonne] = donnees.prs;
      expect(cassee, mot).toMatchObject({ numero: 163, maj: { ok: false, raison: "illisible" }, essai: null });
      expect(bonne, mot).toMatchObject({ numero: 164, maj: { ok: true } });
      expect(donnees.avertissements, mot).toHaveLength(1);
      expect(donnees.avertissements[0], mot).toMatch(/^n° 163 : lecture impossible \(/);
      const plan = decider(donnees);
      expect(plan.notes.join("\n"), mot).toContain("n° 163 : jamais fusionnée seule (illisible)");
      expect(plan.desarmer, mot).toEqual([]);
    }
    // A text that is no JSON is told by the kind of error, never by what the text says.
    const donnees = await recueillirAvec(scenario({ invalide: [`contents/package-lock.json?ref=${SHA}`] })).lu;
    expect(donnees.avertissements).toEqual(["n° 163 : lecture impossible (SyntaxError)"]);
  });

  it("closes a pull request that cannot be read once it is 60 days old: the reading is not needed to close", async () => {
    const vieille = unePr({ number: 50, created_at: "2026-10-01T05:00:00Z" }, SHA2);
    const donnees = await recueillirAvec(scenario({ pulls: [vieille], echecs: { compare: 500 } })).lu;
    expect(donnees.prs[0]?.maj).toEqual({ ok: false, raison: "illisible" });
    expect(decider(donnees).fermer).toEqual([{ numero: 50, jours: 79 }]);
  });

  it("stops the turn when what every pull request depends on cannot be read", async () => {
    await expect(
      recueillirAvec(scenario({ echecs: { "repos/exemple/depot/pulls?state=open": 500 } })).lu,
    ).rejects.toThrow("HTTP 500");
    await expect(
      recueillirAvec(scenario({ echecs: { "collecte.yml/runs?status=in_progress": 500 } })).lu,
    ).rejects.toThrow("HTTP 500");
  });

  describe("the latest merge of Dependabot", () => {
    const FERMEE = `repos/${DEPOT}/pulls?state=closed&sort=updated&direction=desc&per_page=100`;
    const fermee = (extra: Record<string, unknown> = {}) => ({
      number: 120,
      user: { login: "dependabot[bot]", type: "Bot" },
      base: { ref: "main" },
      merged_at: "2026-12-19T09:00:00Z",
      updated_at: "2026-12-19T09:00:05Z",
      ...extra,
    });

    it("reads one page of the closed pull requests, newest first, and takes the latest merge of Dependabot's", async () => {
      const { lu, appels } = recueillirAvec(
        scenario({
          fermees: [
            // Merged by someone else, merged later than Dependabot's: not Dependabot's, never counted.
            fermee({ number: 130, user: { login: "quelquun", type: "User" }, merged_at: "2026-12-19T12:30:00Z" }),
            // Closed without a merge.
            fermee({ number: 129, merged_at: null, updated_at: "2026-12-19T12:00:00Z" }),
            fermee({
              number: 125,
              user: { login: "dependabot[bot]", type: "User" },
              merged_at: "2026-12-19T12:10:00Z",
            }),
            fermee({ number: 124, base: { ref: "donnees" }, merged_at: "2026-12-19T12:20:00Z" }),
            // Dependabot's, merged: the most recent one counts, whatever the order of the page.
            fermee({ number: 121, merged_at: "2026-12-19T07:00:00Z", updated_at: "2026-12-19T07:00:05Z" }),
            fermee({ number: 122, merged_at: "2026-12-19T09:00:00Z", updated_at: "2026-12-19T09:00:05Z" }),
            fermee({ number: 123, merged_at: "2026-12-18T09:00:00Z", updated_at: "2026-12-19T11:00:00Z" }),
          ],
        }),
      );
      const donnees = await lu;
      expect(donnees.derniereFusion).toEqual({ lue: true, le: "2026-12-19T09:00:00.000Z" });
      expect(donnees.avertissements).toEqual([]);
      expect(appels.filter((a) => a.includes("state=closed"))).toEqual([FERMEE]);
      // 13:00 now, 09:00 the latest merge: less than a day, so the merge of the pull request waits.
      const plan = decider(donnees);
      expect(plan.fusionner).toEqual([]);
      expect(plan.notes.join("\n")).toContain(
        "n° 163 : essai vert ; la dernière fusion de Dependabot date de moins de 24 heures",
      );
    });

    it("finds none on a page that holds none of Dependabot's, and the plan merges", async () => {
      const donnees = await recueillirAvec(scenario({ fermees: [fermee({ merged_at: null })] })).lu;
      expect(donnees.derniereFusion).toEqual({ lue: true, le: null });
      expect(decider(donnees).fusionner).toHaveLength(1);
      const autre = await recueillirAvec(scenario()).lu;
      expect(autre.derniereFusion).toEqual({ lue: true, le: null });
      expect(decider(autre).fusionner).toHaveLength(1);
    });

    it("merges on a merge that is old enough, to the second", async () => {
      for (const [le, merge] of [
        ["2026-12-18T13:00:00Z", true],
        ["2026-12-18T13:00:01Z", false],
      ] as const) {
        const donnees = await recueillirAvec(scenario({ fermees: [fermee({ merged_at: le, updated_at: le })] })).lu;
        expect(decider(donnees).fusionner.length > 0, le).toBe(merge);
      }
    });

    it("reads nothing, and so merges nothing, when the list cannot be read, says so, and goes on with the rest", async () => {
      for (const panne of [
        { echecs: { "state=closed": 500 } },
        { echecs: { "state=closed": 403 } },
        { invalide: ["state=closed"] },
        // An empty page is a field that was renamed or an answer cut short, never « none ».
        { fermees: [] },
      ]) {
        const donnees = await recueillirAvec(scenario(panne)).lu;
        expect(donnees.derniereFusion, JSON.stringify(panne)).toEqual({ lue: false, le: null });
        expect(donnees.avertissements).toHaveLength(1);
        expect(donnees.avertissements[0]).toMatch(/^la date de la dernière fusion de Dependabot ne se lit pas \(/);
        expect(donnees.avertissements[0]).toContain(": aucune fusion");
        // The pull request is read all the same; the plan does not merge it, and says why.
        expect(donnees.prs[0]?.maj).toMatchObject({ ok: true });
        const plan = decider(donnees);
        expect(plan.fusionner).toEqual([]);
        expect(plan.notes).toContain(
          "n° 163 : essai vert ; la date de la dernière fusion de Dependabot ne se lit pas : aucune fusion",
        );
      }
      // A date that is no date on a merge of Dependabot's: unreadable as well.
      const mauvaise = await recueillirAvec(scenario({ fermees: [fermee({ merged_at: "hier" })] })).lu;
      expect(mauvaise.derniereFusion).toEqual({ lue: false, le: null });
      expect(decider(mauvaise).fusionner).toEqual([]);
    });

    it("reads a full page as a whole only when it reaches back past the pause, and holds every merge otherwise", async () => {
      const autres = (jusqua: string) =>
        Array.from({ length: 100 }, (_, i) => ({
          number: 500 + i,
          user: { login: "quelquun", type: "User" },
          base: { ref: "main" },
          merged_at: null,
          updated_at: i === 99 ? jusqua : "2026-12-19T12:00:00Z",
        }));
      // A hundred recent ones: a merge of Dependabot's of the last hours could be on the next page.
      const courte = await recueillirAvec(scenario({ fermees: autres("2026-12-19T10:00:00Z") })).lu;
      expect(courte.derniereFusion).toEqual({ lue: false, le: null });
      expect(decider(courte).fusionner).toEqual([]);
      // The page reaches back to 13:00 the day before, the limit: whatever is not on it is older than the pause.
      const longue = await recueillirAvec(scenario({ fermees: autres("2026-12-18T13:00:00Z") })).lu;
      expect(longue.derniereFusion).toEqual({ lue: true, le: null });
      expect(decider(longue).fusionner).toHaveLength(1);
      // An update date that is missing on a full page proves nothing.
      const sansDate = autres("2026-12-18T13:00:00Z").map((p, i) => (i === 99 ? { ...p, updated_at: undefined } : p));
      const inconnue = await recueillirAvec(scenario({ fermees: sansDate })).lu;
      expect(inconnue.derniereFusion).toEqual({ lue: false, le: null });
    });
  });

  describe("the security updates", () => {
    const GHSA = "GHSA-2345-cfgh-jmpq";
    const avis = (extra: Record<string, unknown> = {}) => ({ ghsa_id: GHSA, withdrawn_at: null, ...extra });
    const outil = { nom: "outil", avant: "1.0.0", apres: "1.0.1" };
    const DEMANDE = (version: string) => `advisories?ecosystem=npm&affects=outil%40${version}&per_page=100`;

    it("tells an update that fixes an advisory by the packages that it changes, never by its text", async () => {
      const { lu, appels } = recueillirAvec(scenario({ paquet: outil, avis: { "outil@1.0.0": [avis()] } }));
      const donnees = await lu;
      expect(donnees.prs[0]).toMatchObject({ maj: { ok: true, collecte: false }, securite: true });
      expect(donnees.avertissements).toEqual([]);
      expect(appels.filter((a) => a.startsWith("advisories"))).toEqual([DEMANDE("1.0.0"), DEMANDE("1.0.1")]);
    });

    it("never takes a pull request for a security update because of what it says of itself", async () => {
      // Every pull request of this made-up GitHub carries a title, a text and a label that say « security update »: the
      // advisories of the database decide, and when none was fixed the update is an ordinary one.
      const { lu } = recueillirAvec(scenario({ paquet: outil }));
      const donnees = await lu;
      expect(donnees.prs[0]).toMatchObject({ maj: { ok: true, collecte: false }, securite: false });
      const plan = decider(donnees);
      const collecte = pr({
        numero: 170,
        creee: "2026-12-14T05:00:00Z",
        sha: "e".repeat(40),
        essai: { etat: "vert", id: 70, tentative: 1, artefact: 900, fin: "2026-12-19T09:00:00.000Z" },
      });
      // It waits behind the update of the collection like any other.
      expect(decider({ ...donnees, prs: [...donnees.prs, collecte] }).fusionner.map((f) => f.numero)).toEqual([170]);
      expect(plan.fusionner.map((f) => f.numero)).toEqual([163]);
    });

    it("is not one when the advisory still touches the new version, is withdrawn, or none touches the old one", async () => {
      for (const avisLus of [
        { "outil@1.0.0": [avis()], "outil@1.0.1": [avis()] },
        { "outil@1.0.0": [avis({ withdrawn_at: "2026-12-01T00:00:00Z" })] },
        { "outil@1.0.1": [avis()] },
        {},
      ]) {
        const donnees = await recueillirAvec(scenario({ paquet: outil, avis: avisLus })).lu;
        expect(donnees.prs[0], JSON.stringify(avisLus)).toMatchObject({ maj: { ok: true }, securite: false });
        expect(donnees.avertissements).toEqual([]);
      }
    });

    it("reads the advisories for an update of the collection too: it does not wait for a day since the last merge", async () => {
      const corrige = { "hyparquet@1.34.2": [avis()] };
      const donnees = await recueillirAvec(scenario({ avis: corrige })).lu;
      expect(donnees.prs[0]).toMatchObject({ maj: { ok: true, collecte: true }, securite: true });
      const recente = { lue: true, le: "2026-12-19T12:00:00.000Z" };
      expect(decider({ ...donnees, derniereFusion: recente }).fusionner).toEqual([
        { numero: 163, sha: SHA, collecte: true, securite: true },
      ]);
      const ordinaire = await recueillirAvec(scenario()).lu;
      expect(ordinaire.prs[0]).toMatchObject({ maj: { ok: true, collecte: true }, securite: false });
      expect(decider({ ...ordinaire, derniereFusion: recente }).fusionner).toEqual([]);
    });

    it("takes an advisory list that cannot be read, or that may be cut short, as « no », says so, and keeps reading the pull request", async () => {
      const cent = Array.from({ length: 100 }, () => avis());
      for (const panne of [
        { echecs: { advisories: 500 } },
        { invalide: ["advisories"] },
        { avis: cent },
      ] as Partial<Scenario>[]) {
        const donnees = await recueillirAvec(scenario({ paquet: outil, ...panne })).lu;
        expect(donnees.prs[0], JSON.stringify(panne).slice(0, 40)).toMatchObject({
          maj: { ok: true, collecte: false },
          securite: false,
        });
        expect(donnees.avertissements).toHaveLength(1);
        expect(donnees.avertissements[0]).toMatch(/^n° 163 : les avis de sécurité ne se lisent pas \(/);
        // The pull request is judged as any other, and merged when it is ready.
        expect(decider(donnees).fusionner).toHaveLength(1);
      }
    });

    it("lets a security update merge before an update of the collection that holds a green trial, and not another one", async () => {
      const maison = { ...(await recueillirAvec(scenario({ paquet: outil, avis: { "outil@1.0.0": [avis()] } })).lu) };
      const collecte = pr({
        numero: 170,
        creee: "2026-12-14T05:00:00Z",
        sha: "e".repeat(40),
        essai: { etat: "vert", id: 70, tentative: 1, artefact: 900, fin: "2026-12-19T09:00:00.000Z" },
      });
      expect(decider({ ...maison, prs: [...maison.prs, collecte] }).fusionner.map((f) => f.numero)).toEqual([163]);
      const ordinaire = await recueillirAvec(scenario({ paquet: outil })).lu;
      expect(decider({ ...ordinaire, prs: [...ordinaire.prs, collecte] }).fusionner.map((f) => f.numero)).toEqual([
        170,
      ]);
    });
  });

  it("holds the merges that touch the collection, and says why, when the published day cannot be read", async () => {
    const donnees = await recueillirAvec(scenario({ etat: 500 })).lu;
    expect(donnees.jourPublie).toBeNull();
    expect(donnees.avertissements).toEqual([
      "le jour publié ne se lit pas (HTTP 500 sur repos/exemple/depot/contents/etat.json) : aucune fusion qui touche la collecte",
    ]);
    // The pull request itself is read; the plan only holds its merge, and the warning reaches the summary.
    expect(donnees.prs[0]?.maj).toMatchObject({ ok: true });
    const plan = decider(donnees);
    expect(plan.fusionner).toEqual([]);
    expect(plan.notes[0]).toBe(donnees.avertissements[0]);
    // Before the first day (no file): nothing is wrong, nothing is said.
    const avant = await recueillirAvec(scenario({ etat: 404 })).lu;
    expect(avant.jourPublie).toBeNull();
    expect(avant.avertissements).toEqual([]);
  });

  it("reads every page of the open pull requests, so that the oldest ones, at the end, are closed too", async () => {
    // GitHub lists the newest first: the pull request of 2026-09, the oldest, comes on the second page.
    const recentes = Array.from({ length: 119 }, (_, i) =>
      unePr({ number: 1000 + i, user: { login: "quelquun", type: "User" }, created_at: "2026-12-18T05:00:00Z" }),
    );
    const vieille = unePr(
      {
        number: 7,
        created_at: "2026-09-01T05:00:00Z",
        head: { sha: SHA2, ref: "dependabot/github_actions/x", repo: { full_name: DEPOT } },
      },
      SHA2,
    );
    const { lu, appels } = recueillirAvec(scenario({ pulls: [...recentes, vieille] }));
    const donnees = await lu;
    expect(donnees.lues).toEqual({ ouvertes: 120, dependabot: 1 });
    expect(appels.filter((a) => a.startsWith(`repos/${DEPOT}/pulls?state=open`))).toEqual([
      `repos/${DEPOT}/pulls?state=open&per_page=100&page=1`,
      `repos/${DEPOT}/pulls?state=open&per_page=100&page=2`,
    ]);
    expect(decider(donnees).fermer).toEqual([{ numero: 7, jours: 109 }]);
  });

  it("goes through the pages of a list one by one, 100 at a time, and stops at the first that is not full", async () => {
    const vues: string[] = [];
    const api = async (chemin: string): Promise<unknown> => {
      vues.push(chemin);
      const page = Number(/&page=(\d+)/.exec(chemin)?.[1]);
      return { liste: Array.from({ length: page < 3 ? 100 : 5 }, (_, i) => ({ page, i })) };
    };
    expect(await toutesLesPages(api, "a/b?x=1", { cle: "liste" })).toHaveLength(205);
    expect(vues).toEqual(["a/b?x=1&per_page=100&page=1", "a/b?x=1&per_page=100&page=2", "a/b?x=1&per_page=100&page=3"]);
    // A limit of pages, and an answer that is no list stops the turn.
    expect(await toutesLesPages(api, "a/b", { cle: "liste", max: 3 })).toHaveLength(205);
    await expect(toutesLesPages(async () => ({}), "a/b", { cle: "liste" })).rejects.toThrow("n'est pas une liste");
  });

  it("never hands back a part of a list as if it were the whole: a last page that is still full stops the turn", async () => {
    const pages =
      (pleines: number, reste: number) =>
      async (chemin: string): Promise<unknown> => {
        const page = Number(/&page=(\d+)/.exec(chemin)?.[1]);
        return { liste: Array.from({ length: page <= pleines ? 100 : reste }, (_, i) => ({ page, i })) };
      };
    // Two full pages and a limit of two: there may be more, and it is never guessed.
    await expect(toutesLesPages(pages(2, 5), "a/b", { cle: "liste", max: 2 })).rejects.toThrow(
      "la liste a/b remplit ses 2 pages : elle ne se lit pas en entier",
    );
    await expect(toutesLesPages(pages(10, 0), "a/b", { cle: "liste" })).rejects.toThrow("remplit ses 10 pages");
    await expect(toutesLesPages(pages(1, 0), "a/b?x=1", { cle: "liste", max: 1 })).rejects.toThrow(
      "a/b remplit ses 1 pages",
    );
    // A last page that is not full ends the walk, within the limit or on its edge.
    expect(await toutesLesPages(pages(1, 99), "a/b", { cle: "liste", max: 2 })).toHaveLength(199);
    expect(await toutesLesPages(pages(2, 99), "a/b", { cle: "liste", max: 3 })).toHaveLength(299);
    expect(await toutesLesPages(pages(2, 0), "a/b", { cle: "liste", max: 3 })).toHaveLength(200);
    expect(await toutesLesPages(pages(0, 0), "a/b", { cle: "liste", max: 1 })).toEqual([]);
  });

  it("reads again, at the next turn, a report that cannot be downloaded, and runs no trial again for that", async () => {
    const donnees = await recueillirAvec(scenario(), () => null).lu;
    expect(donnees.prs[0]?.essai).toMatchObject({ etat: "illisible", id: 77, artefact: 900 });
    const plan = decider(donnees);
    expect(plan.relancer).toEqual([]);
    expect(plan.fusionner).toEqual([]);
    expect(plan.notes.join("\n")).toContain("nouvelle lecture au prochain tour");
  });

  it("holds as red a report that downloads but is no report, and makes the whole trial again with its artifact deleted", async () => {
    const donnees = await recueillirAvec(scenario(), () => ({ rapport: null, resume: null })).lu;
    expect(donnees.prs[0]?.essai).toMatchObject({ etat: "rouge", artefact: 900 });
    expect(decider(donnees).relancer).toEqual([{ id: 77, mode: "tout", artefact: 900 }]);
  });

  it("finds the artifact of a trial that failed, so that run again, it does not upload twice", async () => {
    const donnees = await recueillirAvec(scenario({ conclusion: "failure" })).lu;
    expect(donnees.prs[0]?.essai).toMatchObject({ etat: "echec", artefact: 900 });
    expect(decider(donnees).relancer).toEqual([{ id: 77, mode: "echecs", artefact: 900 }]);
  });

  it("turns the automatic merge off for an update of the collection that GitHub was told to merge", async () => {
    const armee = scenario({ pulls: [unePr({ auto_merge: { merge_method: "squash" } })] });
    const donnees = await recueillirAvec(armee).lu;
    expect(donnees.prs[0]).toMatchObject({ fusionAuto: true, maj: { ok: true, collecte: true } });
    // Held for the window: disarmed. Merged by the plan itself in the same turn: left out of the list, never both.
    const tot = decider({ ...donnees, maintenant: utc("2026-12-19T08:00:00") });
    expect(tot.fusionner).toEqual([]);
    expect(tot.desarmer).toEqual([163]);
    const bon = decider(donnees);
    expect(bon.fusionner).toEqual([{ numero: 163, sha: SHA, collecte: true, securite: false }]);
    expect(bon.desarmer).toEqual([]);
  });

  it("refuses an update whose commits are not all the bot's own and signed, and reads nothing more of it", async () => {
    const signe = (extra: Record<string, unknown> = {}) => commitDeDependabot(SHA, extra);
    const refuses: [string, unknown, string][] = [
      [
        "another author",
        [signe({ author: { login: "quelquun", type: "User" } })],
        "un commit de la PR n'est pas de Dependabot",
      ],
      [
        "the bot's name on an account that is no bot",
        [signe({ author: { login: "dependabot[bot]", type: "User" } })],
        "un commit de la PR n'est pas de Dependabot",
      ],
      [
        "no author (a commit of an address with no account)",
        [signe({ author: null })],
        "un commit de la PR n'est pas de Dependabot",
      ],
      [
        "a login like the bot's",
        [signe({ author: { login: "dependabot", type: "Bot" } })],
        "un commit de la PR n'est pas de Dependabot",
      ],
      [
        "the bot's address written by hand, committed and signed by the pusher's own key",
        [signe({ committer: { login: "quelquun", type: "User" } })],
        "un commit de la PR n'est pas validé par GitHub",
      ],
      [
        "a committer that is the bot itself",
        [signe({ committer: { login: "dependabot[bot]", type: "Bot" } })],
        "un commit de la PR n'est pas validé par GitHub",
      ],
      [
        "a committer whose name only starts like GitHub's",
        [signe({ committer: { login: "web-flow2", type: "User" } })],
        "un commit de la PR n'est pas validé par GitHub",
      ],
      [
        "no committer (an address with no account)",
        [signe({ committer: null })],
        "un commit de la PR n'est pas validé par GitHub",
      ],
      ["no committer field", [signe({ committer: undefined })], "un commit de la PR n'est pas validé par GitHub"],
      [
        "a foreign committer on the first commit only",
        [commitDeDependabot("d".repeat(40), { committer: { login: "quelquun", type: "User" } }), signe()],
        "un commit de la PR n'est pas validé par GitHub",
      ],
      [
        "not verified",
        [signe({ commit: { verification: { verified: false, reason: "unsigned" } } })],
        "un commit de la PR n'est pas signé et vérifié par GitHub",
      ],
      [
        "a signature that is not « valid », though it is said verified",
        [signe({ commit: { verification: { verified: true, reason: "gpgverify_unavailable" } } })],
        "un commit de la PR n'est pas signé et vérifié par GitHub",
      ],
      [
        "another reason of a verified commit",
        [signe({ commit: { verification: { verified: true, reason: "unknown_key" } } })],
        "un commit de la PR n'est pas signé et vérifié par GitHub",
      ],
      [
        "a reason in capitals",
        [signe({ commit: { verification: { verified: true, reason: "VALID" } } })],
        "un commit de la PR n'est pas signé et vérifié par GitHub",
      ],
      [
        "no reason",
        [signe({ commit: { verification: { verified: true } } })],
        "un commit de la PR n'est pas signé et vérifié par GitHub",
      ],
      ["no verification field", [signe({ commit: {} })], "un commit de la PR n'est pas signé et vérifié par GitHub"],
      ["no commit field", [signe({ commit: undefined })], "un commit de la PR n'est pas signé et vérifié par GitHub"],
      [
        "verified as a text",
        [signe({ commit: { verification: { verified: "true", reason: "valid" } } })],
        "un commit de la PR n'est pas signé et vérifié par GitHub",
      ],
      [
        "a foreign commit under the bot's, before the head",
        [commitDeDependabot("d".repeat(40), { author: { login: "quelquun", type: "User" } }), signe()],
        "un commit de la PR n'est pas de Dependabot",
      ],
      [
        "a foreign commit after it, unsigned",
        [commitDeDependabot("d".repeat(40)), signe({ commit: { verification: { verified: false } } })],
        "un commit de la PR n'est pas signé et vérifié par GitHub",
      ],
      ["no commit at all", [], "les commits de la PR ne se lisent pas"],
      [
        "a list that does not end at the head that was read",
        [commitDeDependabot("d".repeat(40))],
        "les commits de la PR ne se lisent pas jusqu'au dernier",
      ],
      [
        "a list that may be cut short",
        Array.from({ length: 250 }, (_, i) => commitDeDependabot(i === 249 ? SHA : String(i).padStart(40, "0"))),
        "les commits de la PR ne se lisent pas jusqu'au dernier",
      ],
    ];
    for (const [nom, commits, raison] of refuses) {
      const { lu, appels } = recueillirAvec(scenario({ commits: { 163: commits } }));
      const donnees = await lu;
      expect(donnees.prs[0]?.maj, nom).toEqual({ ok: false, raison });
      // Nothing of the files, the checks or the trial is read: the decision is all that goes on.
      expect(
        appels.some((a) => a.includes("compare/") || a.includes("contents/package") || a.includes("check-runs")),
        nom,
      ).toBe(false);
      const plan = decider(donnees);
      expect(plan.fusionner, nom).toEqual([]);
      expect(plan.notes.join("\n"), nom).toContain(`n° 163 : jamais fusionnée seule (${raison})`);
    }
    // The bot's own commits, signed, one or several, are plain.
    const deux = [commitDeDependabot("d".repeat(40)), signe()];
    const bons = await recueillirAvec(scenario({ commits: { 163: deux } })).lu;
    expect(bons.prs[0]?.maj).toMatchObject({ ok: true });
    // A pull request armed by hand, whose commits are refused, is disarmed all the same.
    const armee = scenario({
      pulls: [unePr({ auto_merge: { merge_method: "squash" } })],
      commits: { 163: [signe({ author: { login: "quelquun", type: "User" } })] },
    });
    expect(decider(await recueillirAvec(armee).lu).desarmer).toEqual([163]);
    // The list is read for this very pull request, whole, and a failed read holds it, as any other.
    const { lu, appels } = recueillirAvec(scenario());
    await lu;
    expect(appels).toContain(depotComplet("pulls/163/commits?per_page=100&page=1"));
    const panne = await recueillirAvec(scenario({ echecs: { "pulls/163/commits": 500 } })).lu;
    expect(panne.prs[0]).toMatchObject({ maj: { ok: false, raison: "illisible" } });
    expect(panne.avertissements).toEqual([
      "n° 163 : lecture impossible (HTTP 500 sur repos/exemple/depot/pulls/163/commits)",
    ]);
  });

  it("knows which commits are the bot's own and signed, from the list that GitHub gives", () => {
    expect(AUTEUR_DES_MISES_A_JOUR).toBe("dependabot[bot]");
    expect(VALIDEUR_DES_COMMITS).toBe("web-flow");
    const bon = (sha: string, extra: Record<string, unknown> = {}) => ({
      sha,
      author: { login: "dependabot[bot]", type: "Bot" },
      committer: { login: "web-flow", type: "User" },
      commit: { verification: { verified: true, reason: "valid" } },
      ...extra,
    });
    expect(refusDesCommits([bon(SHA)], SHA)).toBeNull();
    expect(refusDesCommits([bon(SHA2), bon(SHA)], SHA)).toBeNull();
    // The author alone is no proof: it is written by whoever makes the commit. The committer must be GitHub's web
    // service and the signature must be the valid one, as the bot's real commits show.
    const faux = (extra: Record<string, unknown>) => refusDesCommits([bon(SHA, extra)], SHA);
    expect(faux({ committer: { login: "quelquun", type: "User" } })).toBe(
      "un commit de la PR n'est pas validé par GitHub",
    );
    expect(faux({ committer: null })).toBe("un commit de la PR n'est pas validé par GitHub");
    expect(faux({ committer: undefined })).toBe("un commit de la PR n'est pas validé par GitHub");
    expect(faux({ committer: {} })).toBe("un commit de la PR n'est pas validé par GitHub");
    for (const reason of [
      "unsigned",
      "gpgverify_unavailable",
      "unknown_key",
      "bad_email",
      "expired_key",
      "VALID",
      "",
      undefined,
    ]) {
      expect(faux({ commit: { verification: { verified: true, reason } } }), String(reason)).toBe(
        "un commit de la PR n'est pas signé et vérifié par GitHub",
      );
    }
    expect(faux({ commit: { verification: { verified: false, reason: "valid" } } })).toBe(
      "un commit de la PR n'est pas signé et vérifié par GitHub",
    );
    for (const mauvaise of [
      undefined,
      null,
      "x",
      {},
      [],
      [null],
      [{}],
      [bon(SHA2)],
      [{ ...bon(SHA), sha: undefined }],
    ]) {
      expect(refusDesCommits(mauvaise, SHA), JSON.stringify(mauvaise)).not.toBeNull();
    }
  });

  it("holds a pull request whose commits fill every page it may read, and stops the turn on a list of pull requests that does", async () => {
    // GitHub lists 250 commits at most: 300 is not a list that was ever read in full.
    const trop = Array.from({ length: 300 }, (_, i) =>
      commitDeDependabot(i === 299 ? SHA : String(i).padStart(40, "0")),
    );
    const donnees = await recueillirAvec(scenario({ commits: { 163: trop } })).lu;
    expect(donnees.prs[0]).toMatchObject({ maj: { ok: false, raison: "illisible" } });
    expect(donnees.avertissements).toEqual(["n° 163 : lecture impossible (Error)"]);
    expect(decider(donnees).fusionner).toEqual([]);
    // The open pull requests: a thousand of them fill the ten pages, and nothing is decided on the first nine hundred.
    const mille = Array.from({ length: 1000 }, (_, i) =>
      unePr({ number: 1000 + i, head: { sha: SHA, ref: "dependabot/github_actions/x", repo: { full_name: DEPOT } } }),
    );
    await expect(recueillirAvec(scenario({ pulls: mille })).lu).rejects.toThrow("remplit ses 10 pages");
    const neufCentQuatreVingtDixNeuf = mille.slice(0, 999);
    await expect(recueillirAvec(scenario({ pulls: neufCentQuatreVingtDixNeuf })).lu).resolves.toMatchObject({
      lues: { ouvertes: 999, dependabot: 999 },
    });
  });

  it("reads the newest trials only, so that a long history of trials never stops the turn", async () => {
    // Three hundred and fifty trials of other commits ended after the one of the pull request: it is not on the first page.
    const { lu, appels } = recueillirAvec(scenario({ autresEssais: 350 }));
    const donnees = await lu;
    expect(donnees.avertissements).toEqual([]);
    expect(donnees.essais).toEqual({ enCours: 0, derniereFin: "2026-12-19T11:30:00.000Z" });
    // Its own trial is asked for by its commit, and the plan still merges on it.
    expect(donnees.prs[0]).toMatchObject({ maj: { ok: true, collecte: true }, essai: { etat: "vert", id: 77 } });
    expect(decider(donnees).fusionner).toEqual([{ numero: 163, sha: SHA, collecte: true, securite: false }]);
    // One page of the trials, never a second, and no error for a page that is full.
    const essais = appels.filter((a) => a.includes("event=pull_request"));
    expect(essais).toEqual([
      depotComplet("actions/workflows/collecte.yml/runs?event=pull_request&per_page=100"),
      depotComplet(`actions/workflows/collecte.yml/runs?event=pull_request&head_sha=${SHA}&per_page=100`),
    ]);
    // A trial that is on the first page is not asked for again.
    const peu = recueillirAvec(scenario({ autresEssais: 0 }));
    await peu.lu;
    expect(peu.appels.filter((a) => a.includes("event=pull_request"))).toHaveLength(1);
    // A commit that has no trial at all (none on the first page, none of its own): no trial yet, never a merge.
    const sans = await recueillirAvec(scenario({ autresEssais: 350, pulls: [unePr({}, "c".repeat(40))] })).lu;
    expect(sans.prs[0]?.essai).toMatchObject({ etat: "absent" });
    expect(decider(sans).fusionner).toEqual([]);
  });

  it("counts the collections of the day that run or wait by their status, and never the trials, whoever is newer", async () => {
    const run = (id: number, event: string, status: string) => ({ id, event, status, head_sha: "f".repeat(40) });
    // None: nothing counts.
    expect((await recueillirAvec(scenario()).lu).collectesEnCours).toBe(0);
    // One of each kind of start, in each status that has not ended; trials in the same statuses are left out.
    const donnees = await recueillirAvec(
      scenario({
        collectes: {
          in_progress: [run(1, "schedule", "in_progress"), run(2, "pull_request", "in_progress")],
          queued: [run(3, "workflow_dispatch", "queued"), run(4, "pull_request", "queued")],
          waiting: [run(5, "schedule", "waiting")],
          requested: [run(6, "schedule", "requested")],
          pending: [run(7, "pull_request", "pending")],
        },
      }),
    ).lu;
    expect(donnees.collectesEnCours).toBe(4);
    // A collection that waits behind more than a hundred runs of trials is found all the same (it is on the second page).
    const essais = Array.from({ length: 120 }, (_, i) => run(100 + i, "pull_request", "in_progress"));
    const loin = await recueillirAvec(
      scenario({ collectes: { in_progress: [...essais, run(9, "schedule", "in_progress")] } }),
    ).lu;
    expect(loin.collectesEnCours).toBe(1);
    // Every status is asked for on its own, from the runs of collecte.yml, and the newest fifty are no longer the question.
    const { lu, appels } = recueillirAvec(scenario());
    await lu;
    for (const statut of ["in_progress", "queued", "waiting", "requested", "pending"]) {
      expect(appels, statut).toContain(
        depotComplet(`actions/workflows/collecte.yml/runs?status=${statut}&per_page=100&page=1`),
      );
    }
    expect(appels.some((a) => a.includes("per_page=50"))).toBe(false);
    // A collection running holds the merge that touches the collection, and the trials that would be made.
    const enCours = decider(
      await recueillirAvec(scenario({ collectes: { queued: [run(3, "schedule", "queued")] } })).lu,
    );
    expect(enCours.fusionner).toEqual([]);
    expect(enCours.notes.join("\n")).toContain("une collecte du jour tourne ou attend");
  });

  it("holds a trial that began before the last change of what the collection runs on, whichever path changed", async () => {
    expect(CHEMINS_DE_LA_COLLECTE).toEqual([
      "pipeline",
      "referentiels",
      "package.json",
      "package-lock.json",
      ".github/workflows/collecte.yml",
    ]);
    // Old changes only (the default): the trial is current, and each path is read once, for this one update.
    const { lu, appels } = recueillirAvec(scenario());
    const bon = await lu;
    expect(bon.prs[0]?.essai).toMatchObject({ etat: "vert" });
    const lectures = appels.filter((a) => a.startsWith(depotComplet("commits?sha=main&path=")));
    expect(lectures).toEqual(
      CHEMINS_DE_LA_COLLECTE.map((c) => depotComplet(`commits?sha=main&path=${encodeURIComponent(c)}&per_page=1`)),
    );
    // A change of any one of the paths, after the trial began (09:00 UTC), makes it older than main.
    for (const chemin of CHEMINS_DE_LA_COLLECTE) {
      const donnees = await recueillirAvec(scenario({ changements: { [chemin]: "2026-12-19T10:00:00Z" } })).lu;
      expect(donnees.prs[0]?.essai, chemin).toMatchObject({ etat: "perime", id: 77 });
      const plan = decider(donnees);
      expect(plan.fusionner, chemin).toEqual([]);
      expect(plan.relancer, chemin).toEqual([]);
      expect(plan.notes.join("\n"), chemin).toContain("l'essai est plus ancien que le dernier changement");
    }
    // The change is the latest of the five, whichever is read last; one that came before the trial is in it.
    const avant = await recueillirAvec(
      scenario({ changements: { pipeline: "2026-12-19T08:59:00Z", "package.json": "2026-12-19T08:00:00Z" } }),
    ).lu;
    expect(avant.prs[0]?.essai).toMatchObject({ etat: "vert" });
    // No commit ever touched any of them: nothing is older.
    const aucun = await recueillirAvec(
      scenario({ changements: Object.fromEntries(CHEMINS_DE_LA_COLLECTE.map((c) => [c, null])) }),
    ).lu;
    expect(aucun.prs[0]?.essai).toMatchObject({ etat: "vert" });
    // A commit with no date that can be read, or an answer that is no list, holds the pull request: never read as old.
    const illisible = await recueillirAvec(scenario({ changements: { pipeline: "pas une date" } })).lu;
    expect(illisible.prs[0]).toMatchObject({ maj: { ok: false, raison: "illisible" }, essai: null });
    expect(illisible.avertissements).toEqual(["n° 163 : lecture impossible (Error)"]);
    expect(decider(illisible).fusionner).toEqual([]);
    const panne = await recueillirAvec(scenario({ echecs: { "commits?sha=main&path=referentiels": 500 } })).lu;
    expect(panne.prs[0]).toMatchObject({ maj: { ok: false, raison: "illisible" } });
  });

  it("writes the plan as four lines of JSON for the jobs that follow, and its notes in the summary", async () => {
    const { mkdtempSync, readFileSync: lireFichier, rmSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const dossier = mkdtempSync(`${tmpdir()}/fusion-`);
    try {
      ecrireSorties(
        {
          fusionner: [{ numero: 163, sha: SHA, collecte: true, securite: false }],
          relancer: [{ id: 77, mode: "tout", artefact: 900 }],
          fermer: [],
          desarmer: [164],
          notes: ["n° 163 : fusionnée"],
          lues: { ouvertes: 12, dependabot: 2 },
        },
        { sortie: `${dossier}/sortie.txt`, resume: `${dossier}/resume.md` },
      );
      expect(lireFichier(`${dossier}/sortie.txt`, "utf8")).toBe(
        `fusionner=[{"numero":163,"sha":"${SHA}","collecte":true,"securite":false}]\nrelancer=[{"id":77,"mode":"tout","artefact":900}]\nfermer=[]\ndesarmer=[164]\n`,
      );
      const resume = lireFichier(`${dossier}/resume.md`, "utf8");
      expect(resume).toContain("- n° 163 : fusionnée");
      // The count of what was read comes first, and stands when there is nothing to say.
      expect(resume).toContain("- PR ouvertes lues : 12 ; de Dependabot : 2\n- n° 163 : fusionnée");
    } finally {
      rmSync(dossier, { recursive: true, force: true });
    }
  });

  it("says how many pull requests it read even when it has nothing to say about them", async () => {
    const { mkdtempSync, readFileSync: lireFichier, rmSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const dossier = mkdtempSync(`${tmpdir()}/fusion-`);
    try {
      const donnees = await recueillirAvec(scenario({ pulls: [] })).lu;
      ecrireSorties(decider(donnees), { sortie: `${dossier}/sortie.txt`, resume: `${dossier}/resume.md` });
      expect(lireFichier(`${dossier}/resume.md`, "utf8")).toContain(
        "- PR ouvertes lues : 0 ; de Dependabot : 0\n- Aucune PR de Dependabot à examiner.",
      );
      expect(lireFichier(`${dossier}/sortie.txt`, "utf8")).toBe("fusionner=[]\nrelancer=[]\nfermer=[]\ndesarmer=[]\n");
    } finally {
      rmSync(dossier, { recursive: true, force: true });
    }
  });

  it("asks GitHub with the token as a bearer, and stops on any answer that is not a success", async () => {
    let vu: { adresse: string; entetes: Record<string, string> } | null = null;
    const api = clientGithub("jeton-de-test", async (adresse, options) => {
      vu = { adresse, entetes: options.headers };
      return new Response("{}", { status: 502 });
    });
    await expect(api("repos/exemple/depot/pulls")).rejects.toThrow("HTTP 502");
    expect(vu).toMatchObject({ adresse: "https://api.github.com/repos/exemple/depot/pulls" });
    expect((vu as unknown as { entetes: Record<string, string> }).entetes.Authorization).toBe("Bearer jeton-de-test");
  });
});

describe("the script as the workflow runs it", () => {
  it("loads under Node alone, with no package installed (pipeline/creneau.ts is read as it is)", () => {
    const lu = spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        'await import("./scripts/fusion/regles.mjs"); await import("./scripts/fusion/tour.mjs");',
      ],
      {
        encoding: "utf8",
        env: { PATH: process.env.PATH ?? "", NODE_ENV: "test" },
      },
    );
    expect(lu.stderr).toBe("");
    expect(lu.status).toBe(0);
  });

  it("refuses to run without its token and its repository, in red", () => {
    const lu = spawnSync(process.execPath, ["scripts/fusion/tour.mjs"], {
      encoding: "utf8",
      env: { PATH: process.env.PATH ?? "", NODE_ENV: "test" },
    });
    expect(lu.status).toBe(1);
    expect(lu.stderr).toContain("GH_TOKEN et REPO sont exigés");
  });
});
