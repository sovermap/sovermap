// The planned merge of Dependabot (scripts/fusion/, .github/workflows/fusion-planifiee.yml): the rules, pure, then the
// turn that gathers the facts from a made-up GitHub. No network, no real token.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ATTENTE_AVANT_RATTRAPAGE_HEURES,
  changementsDuVerrou,
  nomDansLAdresse,
  CONTROLES_EXIGES,
  dansLaFenetreDeFusion,
  decider,
  estPaquetDeLaCollecte,
  etatDeLEssai,
  etatDesControles,
  examinerMiseAJour,
  FERMETURE_JOURS,
  GARDES_SANS_OBJET_A_L_ESSAI,
  genreDeMiseAJour,
  ID_APPLICATION_ACTIONS,
  jourAttendu,
  manifesteSeulementMisAJour,
  nomDuPaquet,
  PHRASE_ESSAI_PARTIEL,
  relancesDeControles,
  TENTATIVES_MAX,
  TRAVAUX_DE_L_ESSAI,
  type Controles,
  type Essai,
  type Manifeste,
  type PrAExaminer,
  type Verrou,
} from "../scripts/fusion/regles.mjs";
import { clientGithub, ecrireSorties, recueillir } from "../scripts/fusion/tour.mjs";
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
  });

  const refuse = (
    apres: Verrou,
    options: { fichiers?: string[]; avant?: Manifeste; apresManifeste?: Manifeste } = {},
  ) =>
    examinerMiseAJour({
      fichiers: options.fichiers ?? FICHIERS,
      manifeste: {
        avant: options.avant ?? manifeste({ hyparquet: "1.34.2" }),
        apres: options.apresManifeste ?? manifeste({ hyparquet: "1.35.0" }),
      },
      verrou: { avant, apres },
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
    // An alias says its real name in « name »: the archive must be that package's.
    const alias = refuse(
      verrou({
        "node_modules/hyparquet": entree("1.35.0"),
        "node_modules/next": entree("16.5.2"),
        "node_modules/inoffensif": entree("1.0.0", {
          name: "dns-packet",
          resolved: "https://registry.npmjs.org/dns-packet/-/dns-packet-1.0.0.tgz",
        }),
      }),
    );
    expect(alias).toMatchObject({ ok: true, collecte: true });
    const trompeur = refuse(
      verrou({
        "node_modules/hyparquet": entree("1.35.0"),
        "node_modules/next": entree("16.5.2"),
        "node_modules/inoffensif": entree("1.0.0", {
          resolved: "https://registry.npmjs.org/dns-packet/-/dns-packet-1.0.0.tgz",
        }),
      }),
    );
    expect(trompeur).toMatchObject({ ok: false, raison: "le nom d'un paquet ne correspond pas à son archive" });
    const sansNom = refuse(
      verrou({
        "node_modules/hyparquet": entree("1.35.0"),
        "node_modules/next": entree("16.5.2"),
        "node_modules/inoffensif": entree("1.0.0", {
          resolved: "https://registry.npmjs.org/inoffensif/-/../dns-packet-1.0.0.tgz",
        }),
      }),
    );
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
const BONNES_GARDES = [
  { nom: "collecte menée à son terme", ok: true },
  { nom: "échecs non confirmés sous 2 %", ok: true },
  { nom: "témoins concordants", ok: true },
];
const TRAVAUX_VERTS = TRAVAUX_DE_L_ESSAI.map((nom) => ({ name: nom, conclusion: "success" }));
const run = (extra: Record<string, unknown> = {}) => ({
  id: 77,
  run_attempt: 1,
  status: "completed",
  conclusion: "success",
  ...extra,
});
const essai = (extra: Partial<Parameters<typeof etatDeLEssai>[0]> = {}) =>
  etatDeLEssai({
    run: run(),
    jobs: TRAVAUX_VERTS,
    artefact: { id: 900, expired: false },
    lecture: { rapport: rapport(BONNES_GARDES), resume: "## Collecte du 2026-12-19 (essai)\n" },
    ...extra,
  });

describe("the trial of the collection, for the exact commit of a pull request", () => {
  it("is green when its four jobs ended well and every guard of its report is green", () => {
    expect(essai()).toMatchObject({ etat: "vert", id: 77, artefact: 900 });
  });

  it("lets the witnesses be red (the sample may miss them) and no other guard", () => {
    expect(GARDES_SANS_OBJET_A_L_ESSAI).toEqual(["témoins concordants"]);
    const sansTemoins = rapport(BONNES_GARDES.map((g) => (g.nom === "témoins concordants" ? { ...g, ok: false } : g)));
    expect(essai({ lecture: { rapport: sansTemoins, resume: "" } }).etat).toBe("vert");
    const rouge = rapport(BONNES_GARDES.map((g) => (g.nom.startsWith("échecs") ? { ...g, ok: false } : g)));
    expect(essai({ lecture: { rapport: rouge, resume: "" } })).toMatchObject({ etat: "rouge", artefact: 900 });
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
    expect(essai({ lecture: null }).etat).toBe("rouge");
    expect(essai({ lecture: { rapport: { gardes: [] }, resume: "" } }).etat).toBe("rouge");
  });

  it("is partial when a job that must measure was skipped, though the run ended well", () => {
    const sansSeconde = TRAVAUX_VERTS.map((j) => (j.name === "mesurer-2" ? { ...j, conclusion: "skipped" } : j));
    expect(essai({ jobs: sansSeconde }).etat).toBe("partiel");
    expect(essai({ jobs: null }).etat).toBe("partiel");
  });

  it("names the jobs and the guards that collecte.yml and collecter.ts really have", () => {
    const collecte = readFileSync(".github/workflows/collecte.yml", "utf8");
    for (const nom of TRAVAUX_DE_L_ESSAI) expect(collecte, nom).toMatch(new RegExp(`^ {2}${nom}:$`, "m"));
    const collecter = readFileSync("pipeline/cli/collecter.ts", "utf8");
    for (const nom of GARDES_SANS_OBJET_A_L_ESSAI) expect(collecter).toContain(`nom: "${nom}"`);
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
    prs,
    ...extra,
  });
const echec = (extra: Partial<Essai> = {}) => ({ etat: "echec", id: 77, tentative: 1, ...extra }) as Essai;

describe("the plan of a turn", () => {
  it("merges an update of the collection whose checks and real trial are green, in the window, the day published", () => {
    const plan = tour([pr()]);
    expect(plan.fusionner).toEqual([{ numero: 163, sha: SHA }]);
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
    expect(plan.fusionner).toEqual([{ numero: 163, sha: SHA }]);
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
    expect(avecFusion.fusionner).toEqual([{ numero: 163, sha: SHA }]);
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

  it("merges an update that touches nothing of the collection only when GitHub's automatic merge failed to", () => {
    expect(ATTENTE_AVANT_RATTRAPAGE_HEURES).toBe(2);
    const arme = tour([pr({ maj: SANS_COLLECTE, fusionAuto: true, essai: null })]);
    expect(arme.fusionner).toEqual([]);
    const recent = tour([
      pr({ maj: SANS_COLLECTE, essai: null, controles: { ...verts, vertDepuis: "2026-12-19T12:00:00.000Z" } }),
    ]);
    expect(recent.fusionner).toEqual([]);
    const oublie = tour([pr({ maj: SANS_COLLECTE, essai: null })]);
    expect(oublie.fusionner).toEqual([{ numero: 163, sha: SHA }]);
    // Whatever the hour or the day: nothing of the collection is touched.
    expect(
      tour([pr({ maj: SANS_COLLECTE, essai: null, controles: { ...verts, vertDepuis: "2026-12-19T05:00:00.000Z" } })], {
        maintenant: utc("2026-12-19T08:00:00"),
        jourPublie: null,
      }).fusionner,
    ).toHaveLength(1);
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
});

describe("the turn that gathers the facts, from a made-up GitHub", () => {
  const DEPOT = "exemple/depot";
  const BASE = "b".repeat(40);
  const depotComplet = (chemin: string) => `repos/${DEPOT}/${chemin}`;

  const lockAvant = verrou({ "node_modules/hyparquet": entree("1.34.2"), "node_modules/next": entree("16.5.2") });
  const lockApres = verrou({ "node_modules/hyparquet": entree("1.35.0"), "node_modules/next": entree("16.5.2") });

  const scenario = (extra: Record<string, unknown> = {}) => ({
    pulls: [
      {
        number: 163,
        user: { login: "dependabot[bot]", type: "Bot" },
        base: { ref: "main" },
        head: { sha: SHA, ref: "dependabot/npm_and_yarn/collecte-abc123", repo: { full_name: DEPOT } },
        created_at: "2026-12-12T05:00:00Z",
        auto_merge: null,
      },
    ],
    fichiers: ["package.json", "package-lock.json"],
    ...extra,
  });

  /** A GitHub that answers from the scenario, and writes down every path asked. */
  const fauxGithub = (s: ReturnType<typeof scenario>) => {
    const appels: string[] = [];
    const api = async (chemin: string, options: { brut?: boolean } = {}): Promise<unknown> => {
      appels.push(chemin);
      const url = new URL(`https://exemple.invalid/${chemin}`);
      const p = url.pathname.replace(/^\//, "");
      const introuvable = () => {
        throw Object.assign(new Error("HTTP 404"), { statut: 404 });
      };
      if (p === depotComplet("pulls")) return s.pulls;
      if (/\/pulls\/\d+$/.test(p)) return { mergeable: true };
      if (/\/pulls\/\d+\/files$/.test(p)) return s.fichiers.map((filename) => ({ filename }));
      if (p.startsWith(depotComplet("compare/"))) return { merge_base_commit: { sha: BASE } };
      if (p === depotComplet("contents/etat.json")) {
        return { content: Buffer.from(JSON.stringify({ date: "2026-12-19" })).toString("base64") };
      }
      if (p === depotComplet("contents/package.json") || p === depotComplet("contents/package-lock.json")) {
        expect(options.brut).toBe(true);
        const avant = url.searchParams.get("ref") === BASE;
        return JSON.stringify(
          p.endsWith("package.json")
            ? manifeste({ hyparquet: avant ? "1.34.2" : "1.35.0" })
            : avant
              ? lockAvant
              : lockApres,
        );
      }
      if (p === depotComplet(`commits/${SHA}/check-runs`)) return { check_runs: TOUS_VERTS };
      if (p === depotComplet("actions/workflows/collecte.yml/runs")) {
        if (url.searchParams.get("event") === "pull_request") {
          return {
            workflow_runs: [
              {
                id: 77,
                run_attempt: 1,
                status: "completed",
                conclusion: "success",
                head_sha: SHA,
                head_repository: { full_name: DEPOT },
                updated_at: "2026-12-19T11:00:00Z",
              },
            ],
          };
        }
        return { workflow_runs: [{ id: 5, event: "schedule", status: "completed", head_sha: "f".repeat(40) }] };
      }
      if (p === depotComplet("actions/runs/77/jobs")) return { jobs: TRAVAUX_VERTS };
      if (p === depotComplet("actions/runs/77/artifacts"))
        return { artifacts: [{ id: 900, name: "collecte", expired: false }] };
      return introuvable();
    };
    return { api, appels };
  };
  const lire = () => ({ rapport: rapport(BONNES_GARDES), resume: "## Collecte (essai)\n" });

  it("reads a Dependabot update of the collection, its checks and its trial, and the plan merges it", async () => {
    const { api, appels } = fauxGithub(scenario());
    const donnees = await recueillir({ api, lireArtefact: lire, maintenant: utc("2026-12-19T13:00:00"), depot: DEPOT });
    expect(donnees.jourPublie).toBe("2026-12-19");
    expect(donnees.collectesEnCours).toBe(0);
    expect(donnees.essais).toEqual({ enCours: 0, derniereFin: "2026-12-19T11:00:00.000Z" });
    expect(donnees.prs).toHaveLength(1);
    expect(donnees.prs[0]).toMatchObject({
      numero: 163,
      ecosysteme: "npm",
      maj: { ok: true, genre: "mineure", collecte: true },
      essai: { etat: "vert", id: 77 },
    });
    expect(decider(donnees).fusionner).toEqual([{ numero: 163, sha: SHA }]);
    // The two sides of the change are read at the merge base and at the head, raw.
    expect(appels).toContain(depotComplet(`contents/package-lock.json?ref=${BASE}`));
    expect(appels).toContain(depotComplet(`contents/package-lock.json?ref=${SHA}`));
  });

  it("ignores a pull request that is not Dependabot's, not into main, or from another repository", async () => {
    const base = scenario().pulls[0]!;
    const autres = [
      { ...base, number: 1, user: { login: "quelquun", type: "User" } },
      { ...base, number: 2, user: { login: "dependabot[bot]", type: "User" } },
      { ...base, number: 3, base: { ref: "donnees" } },
      { ...base, number: 4, head: { ...base.head, repo: { full_name: "autre/depot" } } },
      { ...base, number: 5, head: { ...base.head, repo: null } },
    ];
    const { api } = fauxGithub(scenario({ pulls: autres }));
    const donnees = await recueillir({ api, lireArtefact: lire, maintenant: utc("2026-12-19T13:00:00"), depot: DEPOT });
    expect(donnees.prs).toEqual([]);
  });

  it("reads nothing of the files of an update of GitHub Actions, and says the trial is absent when there is none", async () => {
    const base = scenario().pulls[0]!;
    const { api, appels } = fauxGithub(
      scenario({
        pulls: [{ ...base, number: 9, head: { ...base.head, ref: "dependabot/github_actions/actions-abc" } }],
      }),
    );
    const donnees = await recueillir({ api, lireArtefact: lire, maintenant: utc("2026-12-19T13:00:00"), depot: DEPOT });
    expect(donnees.prs[0]).toMatchObject({ ecosysteme: "actions", maj: null, essai: null });
    expect(appels.some((a) => a.includes("/files") || a.includes("compare/"))).toBe(false);
  });

  it("refuses an update that changes another file, without reading its lock file", async () => {
    const { api, appels } = fauxGithub(scenario({ fichiers: ["package.json", "package-lock.json", "app/page.tsx"] }));
    const donnees = await recueillir({ api, lireArtefact: lire, maintenant: utc("2026-12-19T13:00:00"), depot: DEPOT });
    expect(donnees.prs[0]?.maj).toMatchObject({ ok: false });
    expect(appels.some((a) => a.includes("compare/"))).toBe(false);
    expect(decider(donnees).fusionner).toEqual([]);
  });

  it("writes the plan as three lines of JSON for the jobs that follow, and its notes in the summary", async () => {
    const { mkdtempSync, readFileSync: lireFichier, rmSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const dossier = mkdtempSync(`${tmpdir()}/fusion-`);
    try {
      ecrireSorties(
        {
          fusionner: [{ numero: 163, sha: SHA }],
          relancer: [{ id: 77, mode: "tout", artefact: 900 }],
          fermer: [],
          notes: ["n° 163 : fusionnée"],
        },
        { sortie: `${dossier}/sortie.txt`, resume: `${dossier}/resume.md` },
      );
      expect(lireFichier(`${dossier}/sortie.txt`, "utf8")).toBe(
        `fusionner=[{"numero":163,"sha":"${SHA}"}]\nrelancer=[{"id":77,"mode":"tout","artefact":900}]\nfermer=[]\n`,
      );
      expect(lireFichier(`${dossier}/resume.md`, "utf8")).toContain("- n° 163 : fusionnée");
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
