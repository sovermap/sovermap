// The « jour » step of collecte.yml, RUN: its real script, under bash, with a stand-in `gh`, `jq` and `date` (a clock that
// stands still) and one scenario of the Actions caches at a time. The text tests of tests/collecte-workflow.test.ts prove
// that the words are there; this one proves what the script decides: whether a day is done, how many starts it had, how long
// ago, and whether a first half is kept for the second half to be measured alone (the resumption).
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const DEPOT = process.cwd();
const FIXTURES = path.join(DEPOT, "tests", "fixtures", "jour");

/**
 * The script of a step, dedented, as bash runs it: the `run: |` block that follows the line `premiere` (the first line of
 * its script) after the line `entete` (the job's own line, or a step's: where to start looking).
 */
function scriptDe(entete: string, premiere: string): string {
  const texte = readFileSync(path.join(DEPOT, ".github", "workflows", "collecte.yml"), "utf8");
  const lignes = texte.split("\n");
  const debut = lignes.findIndex((l) => l === entete);
  const ligne = lignes.findIndex((l, i) => i > debut && l.trim() === premiere);
  expect(debut, entete).toBeGreaterThan(0);
  expect(ligne, premiere).toBeGreaterThan(debut);
  const corps: string[] = [];
  for (let i = ligne; i < lignes.length; i += 1) {
    const l = lignes[i] ?? "";
    if (l !== "" && !l.startsWith("          ")) break;
    corps.push(l.slice(10));
  }
  return `#!/usr/bin/env bash\nset -eo pipefail\n${corps.join("\n")}\n`;
}

/** The script of the step « publie » of the job « jour », dedented, as bash runs it. */
function scriptDuJour(): string {
  return scriptDe(
    "  jour:",
    "# The published day. Not found (HTTP 404: no data branch yet, the first day) reads as none; any other error",
  );
}

const SHA = "aaaa1111bbbb2222cccc3333dddd4444eeee5555";
const AUTRE_SHA = "9999888877776666555544443333222211110000";
const JOUR = "2026-12-04";
const cache = (cle: string, heure: string) => ({ key: cle, createdAt: `${JOUR}T${heure}:00Z` });

type Scenario = {
  nom: string;
  /** The instant of the run (UTC, hours and minutes of the day). */
  heure: string;
  publie?: string | null;
  caches: { key: string; createdAt: string }[];
  essai?: boolean;
  /** What scripts/fusion/essai-utile.mjs answered, on a pull request. */
  utile?: string;
  execution?: string;
  /** What the step decides: the day is done (nothing is measured), and the run whose first half is kept. */
  faite: boolean;
  reprise1?: string;
};

const SCENARIOS: Scenario[] = [
  { nom: "a new day, no mark: it is measured", heure: "04:05", caches: [], faite: false },
  { nom: "the day is already published: nothing is measured", heure: "09:50", publie: JOUR, caches: [], faite: true },
  {
    nom: "no published state (404, the very first day): it is measured",
    heure: "04:05",
    publie: null,
    caches: [],
    faite: false,
  },
  {
    nom: "three starts already made: nothing more is measured",
    heure: "15:20",
    caches: [
      cache(`collecte-commencee-${JOUR}-1`, "04:02"),
      cache(`collecte-commencee-${JOUR}-2`, "07:30"),
      cache(`collecte-commencee-${JOUR}-3`, "11:00"),
    ],
    faite: true,
  },
  {
    nom: "a start 60 minutes ago, less than the 150 minutes asked: nothing is measured on its heels",
    heure: "09:50",
    caches: [cache(`collecte-commencee-${JOUR}-1`, "08:50")],
    faite: true,
  },
  {
    nom: "a start 160 minutes ago, 150 passed: it is measured again",
    heure: "09:50",
    caches: [cache(`collecte-commencee-${JOUR}-1`, "07:10")],
    faite: false,
  },
  {
    nom: "the marks of the second halves are not starts of the day",
    heure: "09:50",
    caches: [
      cache(`collecte-commencee-${JOUR}-1`, "04:02"),
      cache(`collecte-commencee-${JOUR}-moitie2-1`, "06:10"),
      cache(`collecte-commencee-${JOUR}-moitie2-2`, "07:30"),
    ],
    faite: false,
  },
  {
    nom: "a measurement kept for tomorrow ends the day",
    heure: "09:50",
    caches: [cache(`collecte-veille-${JOUR}-1`, "08:00")],
    faite: true,
  },
  {
    nom: "the same run again (a re-run of its jobs) is never measured again",
    heure: "04:20",
    execution: "555",
    caches: [cache(`collecte-commencee-${JOUR}-555`, "04:05")],
    faite: true,
  },
  {
    nom: "resumption: a first half of the same commit kept, the second started 3 hours ago: the second half is measured alone",
    heure: "12:00",
    caches: [
      cache(`collecte-commencee-${JOUR}-111`, "04:02"),
      cache(`collecte-tranche-1-${JOUR}-111`, "06:10"),
      cache(`collecte-tranche-1-complete-${JOUR}-${SHA}-111`, "06:12"),
      cache(`collecte-commencee-${JOUR}-moitie2-111`, "06:20"),
    ],
    faite: false,
    reprise1: "111",
  },
  {
    nom: "resumption: the second half started 30 minutes ago, less than 40 minutes: refused",
    heure: "12:00",
    caches: [
      cache(`collecte-tranche-1-${JOUR}-111`, "06:10"),
      cache(`collecte-tranche-1-complete-${JOUR}-${SHA}-111`, "06:12"),
      cache(`collecte-commencee-${JOUR}-moitie2-111`, "11:30"),
    ],
    faite: true,
    reprise1: "111",
  },
  {
    nom: "resumption: the second half started 70 minutes ago, 40 minutes passed: permitted (not the 150 minutes of a start)",
    heure: "12:00",
    caches: [
      cache(`collecte-tranche-1-${JOUR}-111`, "06:10"),
      cache(`collecte-tranche-1-complete-${JOUR}-${SHA}-111`, "06:12"),
      cache(`collecte-commencee-${JOUR}-moitie2-111`, "10:50"),
    ],
    faite: false,
    reprise1: "111",
  },
  {
    nom: "resumption: the second half started 39 minutes ago, one minute short of the limit: refused",
    heure: "12:00",
    caches: [
      cache(`collecte-tranche-1-${JOUR}-111`, "06:10"),
      cache(`collecte-tranche-1-complete-${JOUR}-${SHA}-111`, "06:12"),
      cache(`collecte-commencee-${JOUR}-moitie2-111`, "11:21"),
    ],
    faite: true,
    reprise1: "111",
  },
  {
    nom: "resumption: the second half started 41 minutes ago, past the limit: permitted (the clock's restart 47 minutes after a failed mark)",
    heure: "12:00",
    caches: [
      cache(`collecte-tranche-1-${JOUR}-111`, "06:10"),
      cache(`collecte-tranche-1-complete-${JOUR}-${SHA}-111`, "06:12"),
      cache(`collecte-commencee-${JOUR}-moitie2-111`, "11:19"),
    ],
    faite: false,
    reprise1: "111",
  },
  {
    nom: "resumption: three second halves already started: no fourth",
    heure: "14:00",
    caches: [
      cache(`collecte-tranche-1-${JOUR}-111`, "06:10"),
      cache(`collecte-tranche-1-complete-${JOUR}-${SHA}-111`, "06:12"),
      cache(`collecte-commencee-${JOUR}-moitie2-111`, "06:20"),
      cache(`collecte-commencee-${JOUR}-moitie2-222`, "08:20"),
      cache(`collecte-commencee-${JOUR}-moitie2-333`, "10:20"),
    ],
    faite: true,
    reprise1: "111",
  },
  {
    nom: "resumption: the commit of main changed since the first half: everything is measured again",
    heure: "12:00",
    caches: [
      cache(`collecte-commencee-${JOUR}-111`, "04:02"),
      cache(`collecte-tranche-1-${JOUR}-111`, "06:10"),
      cache(`collecte-tranche-1-complete-${JOUR}-${AUTRE_SHA}-111`, "06:12"),
    ],
    faite: false,
  },
  {
    nom: "resumption: the half itself is gone from the cache (its mark stays): everything is measured again",
    heure: "12:00",
    caches: [
      cache(`collecte-commencee-${JOUR}-111`, "04:02"),
      cache(`collecte-tranche-1-complete-${JOUR}-${SHA}-111`, "06:12"),
    ],
    faite: false,
  },
  {
    nom: "resumption after 18:30 UTC: nothing starts",
    heure: "18:40",
    caches: [
      cache(`collecte-tranche-1-${JOUR}-111`, "06:10"),
      cache(`collecte-tranche-1-complete-${JOUR}-${SHA}-111`, "06:12"),
    ],
    faite: true,
    reprise1: "111",
  },
  {
    nom: "a trial that nothing asks for (a package the collection does not run on): nothing is measured",
    heure: "12:00",
    essai: true,
    utile: "non",
    caches: [],
    faite: true,
  },
  {
    nom: "a trial of what the collection runs on: it is measured",
    heure: "12:00",
    essai: true,
    utile: "oui",
    caches: [],
    faite: false,
  },
  {
    nom: "a day's collection is never stopped by the answer that a trial gives",
    heure: "04:05",
    utile: "non",
    caches: [],
    faite: false,
  },
  {
    nom: "a trial never resumes",
    heure: "12:00",
    essai: true,
    caches: [
      cache(`collecte-tranche-1-${JOUR}-111`, "06:10"),
      cache(`collecte-tranche-1-complete-${JOUR}-${SHA}-111`, "06:12"),
    ],
    faite: false,
  },
];

describe("the « jour » step of the collection, run", { timeout: 30_000 }, () => {
  let dossier = "";
  const script = scriptDuJour();

  beforeAll(() => {
    dossier = mkdtempSync(path.join(tmpdir(), "jour-"));
    for (const nom of ["gh", "jq", "date"]) {
      const lanceur = path.join(dossier, nom);
      writeFileSync(
        lanceur,
        `#!/usr/bin/env bash\nexec node "${path.join(FIXTURES, `${nom}.mjs`).replace(/\\/g, "/")}" "$@"\n`,
      );
      chmodSync(lanceur, 0o755);
    }
    writeFileSync(path.join(dossier, "jour.sh"), script);
  });
  afterAll(() => rmSync(dossier, { recursive: true, force: true }));

  it.each(SCENARIOS)("$nom", (s) => {
    const sortie = path.join(dossier, "sortie.txt");
    writeFileSync(sortie, "");
    writeFileSync(
      path.join(dossier, "scenario.json"),
      JSON.stringify({ publie: s.publie === undefined ? "2026-12-03" : s.publie, caches: s.caches }),
    );
    const r = spawnSync("bash", [path.join(dossier, "jour.sh").replace(/\\/g, "/")], {
      env: {
        ...process.env,
        PATH: `${dossier.replace(/\\/g, "/")}${path.delimiter}${process.env["PATH"] ?? ""}`,
        SCENARIO: path.join(dossier, "scenario.json"),
        MAINTENANT: `${JOUR}T${s.heure}:00Z`,
        REPO: "sovermap/sovermap",
        DATE: JOUR,
        SHA,
        GITHUB_RUN_ID: s.execution ?? "999",
        GITHUB_OUTPUT: sortie.replace(/\\/g, "/"),
        ESSAI: s.essai === true ? "true" : "false",
        ESSAI_UTILE: s.utile ?? "",
      },
      encoding: "utf8",
    });
    expect(r.status, `${r.stdout}${r.stderr}`).toBe(0);
    const sorties = Object.fromEntries(
      readFileSync(sortie, "utf8")
        .split("\n")
        .filter((l) => l !== "")
        .map((l) => l.split("=") as [string, string]),
    );
    expect(sorties["faite"]).toBe(String(s.faite));
    expect(sorties["reprise1"] ?? "").toBe(s.reprise1 ?? "");
  });

  it("keeps its error path: a published state that cannot be read stops the step in error (never « not done »)", () => {
    expect(script).toContain("echo \"jour : l'état publié n'a pas pu être lu ; rien n'est mesuré.\" >&2");
    expect(script).toMatch(/pas pu être lu[^\n]*\n\s+exit 1/);
  });
});

// The step that lays the mark « measurement started » of the first half: it refuses, in red, what the « jour » step lets
// through when its clock has moved (a re-run after midnight, after 18:30 UTC), and what two starts could race for.
type ScenarioTemoin = {
  nom: string;
  heure: string;
  jour?: string;
  caches: { key: string; createdAt: string }[];
  execution?: string;
  accepte: boolean;
};
const SCENARIOS_TEMOIN: ScenarioTemoin[] = [
  { nom: "a new day: the mark may be laid", heure: "04:05", caches: [], accepte: true },
  {
    nom: "a re-run after midnight: the day to measure is no longer the clock's, refused",
    heure: "00:30",
    jour: "2026-12-03",
    caches: [],
    accepte: false,
  },
  {
    nom: "after 18:30 UTC: refused (a measurement that could cross midnight)",
    heure: "18:40",
    caches: [],
    accepte: false,
  },
  {
    nom: "three starts already made: refused",
    heure: "15:20",
    caches: [
      cache(`collecte-commencee-${JOUR}-1`, "04:02"),
      cache(`collecte-commencee-${JOUR}-2`, "07:30"),
      cache(`collecte-commencee-${JOUR}-3`, "11:00"),
    ],
    accepte: false,
  },
  {
    nom: "this very run's own mark exists (a re-run of its jobs): refused",
    heure: "04:20",
    execution: "555",
    caches: [cache(`collecte-commencee-${JOUR}-555`, "04:05")],
    accepte: false,
  },
  {
    nom: "a start 60 minutes ago: refused",
    heure: "09:50",
    caches: [cache(`collecte-commencee-${JOUR}-1`, "08:50")],
    accepte: false,
  },
  {
    nom: "a start 160 minutes ago: the mark may be laid",
    heure: "09:50",
    caches: [cache(`collecte-commencee-${JOUR}-1`, "07:10")],
    accepte: true,
  },
  {
    nom: "the marks of the second halves are not starts: the mark may be laid",
    heure: "09:50",
    caches: [
      cache(`collecte-commencee-${JOUR}-1`, "04:02"),
      cache(`collecte-commencee-${JOUR}-moitie2-1`, "09:00"),
    ].map((c, i) => (i === 0 ? { ...c, createdAt: "2026-12-04T05:00:00Z" } : c)),
    accepte: true,
  },
];

describe("the marker step of the first half, run", { timeout: 30_000 }, () => {
  let dossier = "";
  const script = scriptDe("  mesurer-1:", 'if [ "$(date -u +%F)" != "$DATE" ]; then');

  beforeAll(() => {
    dossier = mkdtempSync(path.join(tmpdir(), "temoin-"));
    for (const nom of ["gh", "jq", "date"]) {
      const lanceur = path.join(dossier, nom);
      writeFileSync(
        lanceur,
        `#!/usr/bin/env bash\nexec node "${path.join(FIXTURES, `${nom}.mjs`).replace(/\\/g, "/")}" "$@"\n`,
      );
      chmodSync(lanceur, 0o755);
    }
    writeFileSync(path.join(dossier, "temoin.sh"), script);
  });
  afterAll(() => rmSync(dossier, { recursive: true, force: true }));

  it.each(SCENARIOS_TEMOIN)("$nom", (s) => {
    writeFileSync(path.join(dossier, "scenario.json"), JSON.stringify({ publie: "2026-12-03", caches: s.caches }));
    writeFileSync(path.join(dossier, "resume.md"), "");
    const r = spawnSync("bash", [path.join(dossier, "temoin.sh").replace(/\\/g, "/")], {
      cwd: dossier,
      env: {
        ...process.env,
        PATH: `${dossier.replace(/\\/g, "/")}${path.delimiter}${process.env["PATH"] ?? ""}`,
        SCENARIO: path.join(dossier, "scenario.json"),
        MAINTENANT: `${JOUR}T${s.heure}:00Z`,
        GITHUB_REPOSITORY: "sovermap/sovermap",
        GITHUB_RUN_ID: s.execution ?? "999",
        GITHUB_STEP_SUMMARY: path.join(dossier, "resume.md").replace(/\\/g, "/"),
        DATE: s.jour ?? JOUR,
      },
      encoding: "utf8",
    });
    expect(r.status === 0, `${r.stdout}${r.stderr}`).toBe(s.accepte);
  });
});

// The step of the job « alerter » that tells whether a start of the day remains possible (04/12/2026):
// its real script, under bash, with a stand-in `gh` and `date`, and the real rule (horloge/horaires.mjs) through
// scripts/controle/depart-possible.mjs. The alert « Collecte bloquée » goes only when none remains.
type ScenarioDepart = {
  nom: string;
  heure: string;
  caches: { key: string; createdAt: string }[];
  /** The creation instants of the day's runs of the collection (UTC, hours and minutes), and their events. */
  executions: { cree: string; event?: string }[];
  possible: boolean;
  /** A word the sentence of the answer holds. */
  mot: RegExp;
};

const SCENARIOS_DEPART: ScenarioDepart[] = [
  {
    nom: "120 caches of past days with the same words come first in the list: the day's three marks are still read, the alert goes",
    heure: "15:06",
    caches: [
      ...Array.from({ length: 120 }, (_, i) => ({
        key: `collecte-commencee-2026-12-03-${i}`,
        createdAt: "2026-12-03T05:00:00Z",
      })),
      cache(`collecte-commencee-${JOUR}-1`, "04:12"),
      cache(`collecte-commencee-${JOUR}-2`, "07:40"),
      cache(`collecte-commencee-${JOUR}-3`, "10:56"),
    ],
    executions: [{ cree: "04:00" }, { cree: "07:30" }, { cree: "10:45" }],
    possible: false,
    mot: /trois départs/,
  },
  {
    nom: "04/12, 06:11 : the first start was stopped at 06:08, its mark laid at 04:12: the clock starts again at 07:00, no alert",
    heure: "06:11",
    caches: [cache(`collecte-commencee-${JOUR}-1`, "04:12")],
    executions: [{ cree: "04:00" }],
    possible: true,
    mot: /à 07:00 UTC/,
  },
  {
    nom: "04/12, 09:58 : the second start was stopped, one remains: no alert",
    heure: "09:58",
    caches: [cache(`collecte-commencee-${JOUR}-1`, "04:12"), cache(`collecte-commencee-${JOUR}-2`, "07:40")],
    executions: [{ cree: "04:00" }, { cree: "07:30" }],
    possible: true,
    mot: /peut encore être lancé/,
  },
  {
    nom: "the third start failed too: nothing remains, the alert goes",
    heure: "15:06",
    caches: [
      cache(`collecte-commencee-${JOUR}-1`, "04:12"),
      cache(`collecte-commencee-${JOUR}-2`, "07:40"),
      cache(`collecte-commencee-${JOUR}-3`, "10:56"),
    ],
    executions: [{ cree: "04:00" }, { cree: "07:30" }, { cree: "10:45" }],
    possible: false,
    mot: /trois départs/,
  },
  {
    nom: "a pull request's trials never count as runs of the day (eight of them stop nothing)",
    heure: "09:00",
    caches: [cache(`collecte-commencee-${JOUR}-1`, "04:12")],
    executions: [
      { cree: "04:00" },
      ...Array.from({ length: 8 }, (_, i) => ({ cree: `${String(i + 5).padStart(2, "0")}:00`, event: "pull_request" })),
    ],
    possible: true,
    mot: /peut encore être lancé/,
  },
  {
    nom: "a run that failed at 17:50: the clock has no turn left before 18:00 UTC, the alert goes",
    heure: "17:50",
    caches: [cache(`collecte-commencee-${JOUR}-1`, "07:10")],
    executions: [{ cree: "07:00" }],
    possible: false,
    mot: /plus lancer de départ avant 18:00 UTC/,
  },
  {
    nom: "a measurement kept for tomorrow closes the day: the alert goes",
    heure: "09:00",
    caches: [cache(`collecte-commencee-${JOUR}-1`, "04:12"), cache(`collecte-veille-${JOUR}-1`, "08:30")],
    executions: [{ cree: "04:00" }],
    possible: false,
    mot: /gardée pour demain/,
  },
  {
    nom: "a first half kept and one second half made: a second half remains, no alert",
    heure: "11:00",
    caches: [
      cache(`collecte-commencee-${JOUR}-1`, "04:12"),
      cache(`collecte-commencee-${JOUR}-2`, "07:40"),
      cache(`collecte-commencee-${JOUR}-3`, "09:00"),
      cache(`collecte-tranche-1-${JOUR}-111`, "06:10"),
      cache(`collecte-tranche-1-complete-${JOUR}-${SHA}-111`, "06:12"),
      cache(`collecte-commencee-${JOUR}-moitie2-111`, "08:40"),
    ],
    executions: [{ cree: "04:00" }, { cree: "07:30" }, { cree: "08:30" }],
    possible: true,
    mot: /seconde moitié/,
  },
];

describe(
  "the « depart » step of the alerting job, run (no alert while a start remains)",
  { timeout: 30_000 },
  () => {
    let dossier = "";
    const script = scriptDe(
      "  alerter:",
      "for genre in collecte-veille collecte-commencee collecte-tranche-1-complete collecte-tranche-1; do",
    ).replace(
      "scripts/controle/depart-possible.mjs",
      path.join(DEPOT, "scripts", "controle", "depart-possible.mjs").replace(/\\/g, "/"),
    );

    beforeAll(() => {
      dossier = mkdtempSync(path.join(tmpdir(), "depart-"));
      for (const nom of ["gh", "date"]) {
        const lanceur = path.join(dossier, nom);
        writeFileSync(
          lanceur,
          `#!/usr/bin/env bash\nexec node "${path.join(FIXTURES, `${nom}.mjs`).replace(/\\/g, "/")}" "$@"\n`,
        );
        chmodSync(lanceur, 0o755);
      }
      writeFileSync(path.join(dossier, "depart.sh"), script);
    });
    afterAll(() => rmSync(dossier, { recursive: true, force: true }));

    it.each(SCENARIOS_DEPART)("$nom", (s) => {
      const sortie = path.join(dossier, "sortie.txt");
      writeFileSync(sortie, "");
      writeFileSync(path.join(dossier, "resume.md"), "");
      writeFileSync(
        path.join(dossier, "scenario.json"),
        JSON.stringify({
          publie: "2026-12-03",
          caches: s.caches,
          executions: s.executions.map((e) => ({
            createdAt: `${JOUR}T${e.cree}:00Z`,
            event: e.event ?? "workflow_dispatch",
          })),
        }),
      );
      const r = spawnSync("bash", [path.join(dossier, "depart.sh").replace(/\\/g, "/")], {
        cwd: dossier,
        env: {
          ...process.env,
          PATH: `${dossier.replace(/\\/g, "/")}${path.delimiter}${process.env["PATH"] ?? ""}`,
          SCENARIO: path.join(dossier, "scenario.json"),
          MAINTENANT: `${JOUR}T${s.heure}:00Z`,
          REPO: "sovermap/sovermap",
          DATE: JOUR,
          SHA,
          GITHUB_OUTPUT: sortie.replace(/\\/g, "/"),
          GITHUB_STEP_SUMMARY: path.join(dossier, "resume.md").replace(/\\/g, "/"),
        },
        encoding: "utf8",
      });
      expect(r.status, `${r.stdout}${r.stderr}`).toBe(0);
      const sorties = Object.fromEntries(
        readFileSync(sortie, "utf8")
          .split("\n")
          .filter((l) => l !== "")
          .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)] as [string, string]),
      );
      expect(sorties["possible"]).toBe(String(s.possible));
      expect(sorties["raison"]).toMatch(s.mot);
      // The sentence is in the run's summary, under its own title; the work files are removed.
      expect(readFileSync(path.join(dossier, "resume.md"), "utf8")).toContain("### Départ du jour");
    });

    it("goes on writing nothing to the outputs when its rule cannot be read (the alert then goes: the step is allowed to fail)", () => {
      // A commit that is not one: the script refuses (exit 2), the step fails, `possible` is never « true ».
      writeFileSync(
        path.join(dossier, "scenario.json"),
        JSON.stringify({ publie: "2026-12-03", caches: [], executions: [] }),
      );
      const sortie = path.join(dossier, "sortie2.txt");
      writeFileSync(sortie, "");
      const r = spawnSync("bash", [path.join(dossier, "depart.sh").replace(/\\/g, "/")], {
        cwd: dossier,
        env: {
          ...process.env,
          PATH: `${dossier.replace(/\\/g, "/")}${path.delimiter}${process.env["PATH"] ?? ""}`,
          SCENARIO: path.join(dossier, "scenario.json"),
          MAINTENANT: `${JOUR}T09:00:00Z`,
          REPO: "sovermap/sovermap",
          DATE: JOUR,
          SHA: "pas-un-commit",
          GITHUB_OUTPUT: sortie.replace(/\\/g, "/"),
          GITHUB_STEP_SUMMARY: path.join(dossier, "resume.md").replace(/\\/g, "/"),
        },
        encoding: "utf8",
      });
      expect(r.status).not.toBe(0);
      expect(readFileSync(sortie, "utf8")).not.toContain("possible=true");
    });
  },
);
