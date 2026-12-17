// The clock (the owner's point 05, (4)): its table equals the « cron » lines of the workflows; its guards never start a
// second measurement in a day, never an archive after the 1st's collection; it cancels only a late scheduled run it
// already replaced; it writes once per outage (the data's age) and once a day at most (what it cannot read); and one turn, against a made-up GitHub, signs its token and starts
// what GitHub skipped. No network: fetch is replaced.
import { generateKeyPairSync, verify } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  aAnnuler,
  alerteDuMatin,
  alerteVieille,
  aRelancer,
  collecteARelancer,
  dernierDepart,
  departRestePossible,
  etapeDuRetard,
  type Execution,
  HORAIRES,
  lire,
  tombe,
} from "../horloge/horaires.mjs";
import { tour } from "../horloge/worker.mjs";
import { refusDeploiement } from "../scripts/horloge/garde-main.mjs";

const H = 3_600_000;
const M = 60_000;
const jour = (j: number, h: number, m = 0) => Date.UTC(2026, 11, j, h, m);
let prochain = 1;
const run = (r: Partial<Execution> & { cree: number }): Execution => ({
  id: prochain++,
  evenement: "schedule",
  statut: "completed",
  conclusion: "success",
  parHorloge: false,
  ...r,
});
const executions = (o: Record<string, Execution[]>) => new Map(Object.entries(o));
const fichiersDe = (r: { fichier: string }[]) => r.map((x) => x.fichier);
/** Every workflow the clock may start, read without a run, then the given runs over them (a workflow left unread is
 * never started: the fresh review of PR 17). */
const lus = (o: Record<string, Execution[]> = {}) =>
  executions({ ...Object.fromEntries(HORAIRES.filter((h) => h.relance).map((h) => [h.fichier, []])), ...o });
type Envoi = (message: {
  to: string;
  from: { email: string; name: string };
  subject: string;
  text: string;
}) => Promise<{
  messageId: string;
}>;

describe("the clock's table", () => {
  const fichiers = readdirSync(".github/workflows").filter((f) => f.endsWith(".yml"));
  const cronsDe = (texte: string) => [...texte.matchAll(/^\s*-\s*cron:\s*"([^"]+)"/gm)].map((m) => m[1]);

  it("equals the « cron » lines of the workflows, each workflow that has one, and no other", () => {
    const planifies = fichiers.filter((f) => cronsDe(readFileSync(`.github/workflows/${f}`, "utf8")).length > 0);
    expect(HORAIRES.map((h) => h.fichier).sort()).toEqual(planifies.sort());
    for (const h of HORAIRES) {
      const texte = readFileSync(`.github/workflows/${h.fichier}`, "utf8");
      expect(h.crons, h.fichier).toEqual(cronsDe(texte));
      // It starts only what can be started by hand, and sends only inputs the workflow declares.
      expect(h.relance, h.fichier).toBe(/^\s*workflow_dispatch:/m.test(texte));
      for (const entree of Object.keys(h.entrees ?? {}))
        expect(texte, h.fichier).toMatch(new RegExp(`^\\s{6}${entree}:`, "m"));
    }
  });

  it("reads each of its own lines, and refuses a form it cannot read as GitHub does", () => {
    for (const h of HORAIRES) for (const c of h.crons) expect(() => lire(c), c).not.toThrow();
    for (const faux of ["*/15 * * * *", "0 4 * JAN *", "0 4 * * 7", "0 4 1-10/2 * *", "0 4 1 * 1", "0 4 * *"]) {
      expect(() => lire(faux), faux).toThrow();
    }
  });

  it("searches a time hour by hour, cheaply enough for the free plan's 10 ms of processor (the fresh review of PR 17)", () => {
    const ensemble = lus({
      "collecte.yml": [run({ cree: jour(2, 5, 46), statut: "queued", conclusion: null })],
      "fraicheur.yml": [run({ cree: jour(2, 6, 50), statut: "queued", conclusion: null })],
    });
    const debut = performance.now();
    for (let i = 0; i < 200; i += 1) {
      aRelancer(jour(2, 6, 0) + i * M, ensemble);
      // The collection's own rule too: a published day that is not today, as the Worker reads it.
      aRelancer(jour(2, 6, 0) + i * M, ensemble, "2026-12-01");
      aAnnuler(ensemble);
    }
    // Far below a millisecond a turn on this machine; the bound leaves room for a slow runner.
    expect((performance.now() - debut) / 200).toBeLessThan(2);
  });

  it("reads « cron » lines as GitHub does, in UTC", () => {
    expect(tombe("41 */6 * * *", jour(2, 6, 41))).toBe(true);
    expect(tombe("41 */6 * * *", jour(2, 7, 41))).toBe(false);
    expect(tombe("13 0 1 * *", jour(1, 0, 13))).toBe(true);
    expect(tombe("13 0 1 * *", jour(2, 0, 13))).toBe(false);
    // 30/11/2026 is a Monday.
    expect(tombe("23 13 * * 1", Date.UTC(2026, 10, 30, 13, 23))).toBe(true);
    expect(dernierDepart(["17 3 * * *", "47 9 * * *"], jour(2, 9, 0))).toBe(jour(2, 3, 17));
  });
});

describe("the collection's own rule: the clock starts it while the day is not published (B.3)", () => {
  const AUJOURDHUI = "2026-12-02";
  const HIER = "2026-12-01";

  it("starts the day from midnight UTC, when it is not published and nothing ran (chantier 6, A.0)", () => {
    // A whole collection lasts about 4 h 30: only a start at midnight publishes before 05:00 and leaves the morning for a
    // second try. The day that ends at 23:45 is the published one: nothing to start.
    expect(collecteARelancer(jour(1, 23, 45), [], HIER)).toBe(false);
    expect(collecteARelancer(jour(2, 0, 0), [], HIER)).toBe(true);
    expect(collecteARelancer(jour(2, 0, 15), [run({ cree: jour(1, 4, 5) })], HIER)).toBe(true);
    expect(collecteARelancer(jour(2, 4, 12), [run({ cree: jour(1, 4, 5) })], HIER)).toBe(true);
    // Through aRelancer too, from « main », as the schedule would (the same dispatch).
    expect(aRelancer(jour(2, 0, 15), lus({ "collecte.yml": [] }), HIER)).toContainEqual({
      fichier: "collecte.yml",
      depart: jour(2, 0, 15),
      entrees: {},
    });
  });

  it("11/12/2026: a scheduled run cancelled while it waited does not push the retry back (09:00, not 10:45)", () => {
    // The three runs of the morning of 11/12: GitHub's start of 02:54 stopped by its time limit at 05:55, the clock's
    // start of 06:00 stopped by the emergency rule at 08:39, and GitHub's late start of 07:36, cancelled while waiting
    // at 07:45.
    const matin = [
      run({ cree: jour(2, 2, 54), conclusion: "cancelled", dureeMs: 181 * M }),
      run({
        cree: jour(2, 6, 0),
        evenement: "workflow_dispatch",
        conclusion: "failure",
        dureeMs: 159 * M,
        parHorloge: true,
      }),
      run({ cree: jour(2, 7, 36), conclusion: "cancelled", dureeMs: 8 * M }),
    ];
    expect(collecteARelancer(jour(2, 8, 45), matin, HIER)).toBe(false);
    expect(collecteARelancer(jour(2, 9, 0), matin, HIER)).toBe(true);
    // A scheduled run that ran for hours before its time limit cut it keeps its wait; so does a start of the clock,
    // whatever its end: only a scheduled run cancelled while an older run held the group counts for nothing.
    const longue = [run({ cree: jour(2, 6, 0), conclusion: "cancelled", dureeMs: 181 * M })];
    expect(collecteARelancer(jour(2, 8, 59), longue, HIER)).toBe(false);
    const courteDeLHorloge = [
      run({
        cree: jour(2, 6, 0),
        evenement: "workflow_dispatch",
        conclusion: "cancelled",
        dureeMs: 8 * M,
        parHorloge: true,
      }),
    ];
    expect(collecteARelancer(jour(2, 8, 59), courteDeLHorloge, HIER)).toBe(false);
  });

  it("a scheduled run cancelled under an older run never delays the retry, whatever time it waited (fresh review)", () => {
    // The clock cancels at its next turn: the wait lasted 0 to 15 minutes. 14 minutes: a threshold of 12 would have kept it.
    const tenait = run({
      cree: jour(2, 6, 0),
      evenement: "workflow_dispatch",
      conclusion: "failure",
      dureeMs: 159 * M,
      parHorloge: true,
    });
    const attente = run({ cree: jour(2, 7, 36), conclusion: "cancelled", dureeMs: 14 * M });
    expect(collecteARelancer(jour(2, 8, 59), [tenait, attente], HIER)).toBe(false);
    expect(collecteARelancer(jour(2, 9, 0), [tenait, attente], HIER)).toBe(true);
    // Cancelled with nothing older holding the group (by hand): it may have measured, it keeps its wait.
    const seule = run({ cree: jour(2, 7, 36), conclusion: "cancelled", dureeMs: 14 * M });
    expect(collecteARelancer(jour(2, 10, 35), [seule], HIER)).toBe(false);
    expect(collecteARelancer(jour(2, 10, 36), [seule], HIER)).toBe(true);
    // An unreadable duration keeps the wait as well (the careful reading).
    const inconnue = run({ cree: jour(2, 7, 36), conclusion: "cancelled", dureeMs: null });
    expect(collecteARelancer(jour(2, 10, 35), [tenait, inconnue], HIER)).toBe(false);
    expect(collecteARelancer(jour(2, 10, 36), [tenait, inconnue], HIER)).toBe(true);
  });

  it("never starts a published day, nor one it cannot read, and a day in the future switches nothing off", () => {
    expect(collecteARelancer(jour(2, 9, 0), [], AUJOURDHUI)).toBe(false);
    expect(collecteARelancer(jour(2, 9, 0), [], null)).toBe(false);
    // A corrupted or future date must never switch the clock off: only today's day blocks.
    expect(collecteARelancer(jour(2, 9, 0), [], "2099-01-01")).toBe(true);
    expect(collecteARelancer(jour(2, 9, 0), [], "2026-02-30")).toBe(true);
  });

  it("never starts one while one runs or waits, nor one on the heels of the last (180 minutes)", () => {
    for (const statut of ["in_progress", "queued", "waiting", "pending", "requested"]) {
      const enCours = [run({ cree: jour(2, 2, 16), statut, conclusion: null })];
      expect(collecteARelancer(jour(2, 9, 0), enCours, HIER), statut).toBe(false);
    }
    // A run that failed 2 h ago: too soon; 180 minutes later (the workflow counts 150 from its mark, written some
    // minutes after the run is created): the day starts again.
    const echec = [run({ cree: jour(2, 4, 10), conclusion: "failure" })];
    expect(collecteARelancer(jour(2, 7, 9), echec, HIER)).toBe(false);
    expect(collecteARelancer(jour(2, 7, 10), echec, HIER)).toBe(true);
    // A run that ended well but published nothing (a long run: it measured, a guard stopped it, a later check kept it
    // out of the day) is no « done » day either.
    const longue = [run({ cree: jour(2, 4, 10), conclusion: "success", dureeMs: 90 * M })];
    expect(collecteARelancer(jour(2, 7, 10), longue, HIER)).toBe(true);
    // A run the workflow refused at once (a success of seconds): the day is probably done or capped: 6 hours.
    const refusee = [run({ cree: jour(2, 4, 10), conclusion: "success", dureeMs: 40_000 })];
    expect(collecteARelancer(jour(2, 9, 0), refusee, HIER)).toBe(false);
    expect(collecteARelancer(jour(2, 10, 10), refusee, HIER)).toBe(true);
    // A success of a few minutes: a probe that found the machine degraded: the day starts again 15 minutes later.
    const sonde = [run({ cree: jour(2, 4, 10), conclusion: "success", dureeMs: 7 * M })];
    expect(collecteARelancer(jour(2, 4, 24), sonde, HIER)).toBe(false);
    expect(collecteARelancer(jour(2, 4, 25), sonde, HIER)).toBe(true);
    // An unreadable duration keeps the common wait.
    const inconnue = [run({ cree: jour(2, 4, 10), conclusion: "success", dureeMs: null })];
    expect(collecteARelancer(jour(2, 4, 25), inconnue, HIER)).toBe(false);
  });

  it("a refused run of the day before never delays the day's first start (11/12 and 15/12/2026)", () => {
    const refusee = (cree: number) => run({ cree, conclusion: "success", dureeMs: 18_000 });
    // 11/12: the day published at 15:01, then GitHub's start of 15:17 came at 19:32 and was refused (the 12th waited
    // until 01:45).
    const onze = [run({ cree: jour(11, 10, 45), conclusion: "success", dureeMs: 4 * H }), refusee(jour(11, 19, 32))];
    expect(collecteARelancer(jour(11, 23, 45), onze, "2026-12-11")).toBe(false);
    expect(collecteARelancer(jour(12, 0, 0), onze, "2026-12-11")).toBe(true);
    // 15/12: the clock's run of 00:15, two refused starts in the day, then GitHub's start of 15:17 at 23:05 (the 16th
    // waited until 02:15).
    const quinze = [
      run({ cree: jour(15, 0, 15), conclusion: "success", dureeMs: 5 * H, evenement: "workflow_dispatch" }),
      refusee(jour(15, 7, 4)),
      refusee(jour(15, 11, 59)),
      refusee(jour(15, 23, 5)),
    ];
    expect(collecteARelancer(jour(15, 23, 45), quinze, "2026-12-15")).toBe(false);
    expect(collecteARelancer(jour(16, 0, 0), quinze, "2026-12-15")).toBe(true);
    // Across midnight, the wait of a run that did something still holds, and a refusal after it neither lengthens it
    // nor hides it.
    const tard = [run({ cree: jour(1, 23, 0), conclusion: "failure" }), refusee(jour(1, 23, 10))];
    expect(collecteARelancer(jour(2, 1, 59), tard, HIER)).toBe(false);
    expect(collecteARelancer(jour(2, 2, 0), tard, HIER)).toBe(true);
    // Refusals of the day before only: nothing to wait for.
    expect(collecteARelancer(jour(2, 0, 0), [refusee(jour(1, 23, 50))], HIER)).toBe(true);
    // A refusal of today still holds 6 hours, whatever came the day before.
    const matin = [refusee(jour(1, 23, 5)), refusee(jour(2, 3, 30))];
    expect(collecteARelancer(jour(2, 9, 29), matin, HIER)).toBe(false);
    expect(collecteARelancer(jour(2, 9, 30), matin, HIER)).toBe(true);
  });

  it("starts nothing after 17:45 UTC (the workflow refuses a mark written after 18:30), and at most eight runs a day", () => {
    expect(collecteARelancer(jour(2, 17, 59), [], HIER)).toBe(true);
    expect(collecteARelancer(jour(2, 18, 0), [], HIER)).toBe(false);
    const huit = Array.from({ length: 8 }, (_, i) => run({ cree: jour(2, 4, 0) + i * 10 * M }));
    expect(collecteARelancer(jour(2, 17, 0), huit, HIER)).toBe(false);
    expect(collecteARelancer(jour(2, 17, 0), huit.slice(0, 7), HIER)).toBe(true);
    // The runs of yesterday are not today's: eight of them stop nothing.
    const hier = Array.from({ length: 8 }, (_, i) => run({ cree: jour(1, 5, 0) + i * 10 * M }));
    expect(collecteARelancer(jour(2, 9, 0), hier, HIER)).toBe(true);
  });

  it("never counts a pull request's trial as a run of the day, and never starts one while a trial measures", () => {
    const essaiFini = [run({ cree: jour(2, 6, 0), evenement: "pull_request" })];
    expect(collecteARelancer(jour(2, 6, 30), essaiFini, HIER)).toBe(true);
    for (const statut of ["in_progress", "queued"]) {
      const essai = lus({
        "collecte.yml": [run({ cree: jour(2, 5, 20), evenement: "pull_request", statut, conclusion: null })],
      });
      expect(fichiersDe(aRelancer(jour(2, 5, 45), essai, HIER)), statut).not.toContain("collecte.yml");
    }
  });

  it("keeps the old reading by scheduled times when the published day is unknown", () => {
    const r = aRelancer(jour(2, 4, 5), lus({ "collecte.yml": [run({ cree: jour(1, 5, 46) })] }), null);
    // (the first start of the day: 00:00 UTC; the last: 17:45)
    expect(r).toContainEqual({ fichier: "collecte.yml", depart: jour(2, 3, 17), entrees: {} });
  });
});

describe("a start of the day that remains possible: the alert « Collecte bloquée » waits for none (point 12, 04/12/2026)", () => {
  const J = "2026-12-04";
  const SHA = "a".repeat(40);
  const cache = (cle: string, h: number, m = 0) => ({
    key: cle,
    createdAt: new Date(Date.UTC(2026, 11, 4, h, m)).toISOString(),
  });
  const depart = (n: number, h: number, m = 0) => cache(`collecte-commencee-${J}-${n}`, h, m);
  const seconde = (n: number, h: number, m = 0) => cache(`collecte-commencee-${J}-moitie2-${n}`, h, m);
  const evaluer = (maintenant: number, caches: { key: string; createdAt: string }[], creations: number[], sha = SHA) =>
    departRestePossible({ maintenant, jour: J, sha, caches, creations });

  it("is possible after the first start's emergency stop of 04/12 (06:11): the clock starts again at 07:00", () => {
    // The run was created at 04:00:10 and stopped at about 06:08; its mark was laid at 04:12.
    const r = evaluer(jour(4, 6, 11), [depart(1, 4, 12)], [jour(4, 4, 0)]);
    expect(r.possible).toBe(true);
    expect(r.raison).toMatch(/Un départ du jour peut encore être lancé par l'horloge à 07:00 UTC/);
  });

  it("is possible after the second start's stop of 04/12 (09:58): the clock's turn is the first quarter of an hour after 180 minutes", () => {
    // Created at 07:30, ended 09:58: 180 minutes after its creation is 10:30, a turn of the clock.
    const r = evaluer(jour(4, 9, 58), [depart(1, 4, 12), depart(2, 7, 40)], [jour(4, 4, 0), jour(4, 7, 30)]);
    expect(r.possible).toBe(true);
    expect(r.raison).toMatch(/à 10:30 UTC/);
    // Created at 07:31, the same stop: the turn after 10:31 is 10:45.
    expect(
      evaluer(jour(4, 9, 58), [depart(1, 4, 12), depart(2, 7, 40)], [jour(4, 4, 0), jour(4, 7, 31)]).raison,
    ).toMatch(/à 10:45 UTC/);
  });

  it("is no longer possible after the third start: three starts a day at most", () => {
    const caches = [depart(1, 4, 12), depart(2, 7, 40), depart(3, 10, 56)];
    const r = evaluer(jour(4, 15, 6), caches, [jour(4, 4, 0), jour(4, 7, 30), jour(4, 10, 45)]);
    expect(r).toEqual({ possible: false, raison: "Les trois départs du jour ont déjà commencé." });
  });

  it("is no longer possible once the clock has no turn before 18:00 UTC (its last turn is 17:45)", () => {
    // A run that failed at 17:50: its next turn would be 18:00.
    const tard = evaluer(jour(4, 17, 50), [depart(1, 7, 0)], [jour(4, 7, 0)]);
    expect(tard.possible).toBe(false);
    expect(tard.raison).toMatch(
      /ne peut plus lancer de départ avant 18:00 UTC \(son prochain tour possible serait à 18:00 UTC\)/,
    );
    // At 17:30 the 17:45 turn is still there (more than 180 minutes after the run's creation).
    expect(evaluer(jour(4, 17, 30), [depart(1, 7, 0)], [jour(4, 7, 0)]).possible).toBe(true);
    // A run created at 15:20 and failed at 15:40: 180 minutes after its creation is 18:20: no turn left.
    const trop = evaluer(jour(4, 15, 40), [depart(1, 4, 12), depart(2, 15, 30)], [jour(4, 4, 0), jour(4, 15, 20)]);
    expect(trop.possible).toBe(false);
    expect(trop.raison).toMatch(/son prochain tour possible serait à 18:30 UTC/);
  });

  it("is no longer possible once a measurement of the day is kept for tomorrow, nor when eight runs were created", () => {
    const veille = evaluer(
      jour(4, 9, 0),
      [depart(1, 4, 12), cache(`collecte-veille-${J}-777`, 8, 30)],
      [jour(4, 4, 0)],
    );
    expect(veille).toEqual({
      possible: false,
      raison: "Une mesure fiable du jour est gardée pour demain : le jour est clos.",
    });
    const huit = Array.from({ length: 8 }, (_, i) => jour(4, 4, 0) + i * 5 * M);
    const r = evaluer(jour(4, 9, 0), [depart(1, 4, 12)], huit);
    expect(r.possible).toBe(false);
    expect(r.raison).toMatch(/8 exécutions de la collecte/);
    expect(evaluer(jour(4, 9, 0), [depart(1, 4, 12)], huit.slice(0, 7)).possible).toBe(true);
  });

  it("counts a first half that ended well and is kept: only the second halves count then, three at most", () => {
    const gardee = [
      depart(1, 4, 12),
      cache(`collecte-tranche-1-${J}-111`, 6, 10),
      cache(`collecte-tranche-1-complete-${J}-${SHA}-111`, 6, 12),
    ];
    // Three starts made but a first half kept: a second half may start, as the « jour » step lets it.
    const trois = [...gardee, depart(2, 7, 0), depart(3, 9, 0)];
    const r = evaluer(jour(4, 11, 0), [...trois, seconde(1, 8, 40)], [jour(4, 4, 0), jour(4, 6, 50), jour(4, 8, 30)]);
    expect(r.possible).toBe(true);
    expect(r.raison).toMatch(/^La seconde moitié du jour peut encore être lancée/);
    // Three second halves made: no fourth.
    const fin = evaluer(
      jour(4, 14, 0),
      [...gardee, seconde(1, 8, 40), seconde(2, 11, 40), seconde(3, 12, 50)],
      [jour(4, 4, 0), jour(4, 8, 30), jour(4, 11, 30), jour(4, 12, 40)],
    );
    expect(fin).toEqual({ possible: false, raison: "Les trois secondes moitiés du jour ont déjà commencé." });
    // The half kept by another commit of main, or gone from the cache, is no first half: whole starts count again.
    const autre = [
      depart(1, 4, 12),
      depart(2, 7, 0),
      depart(3, 9, 0),
      cache(`collecte-tranche-1-${J}-111`, 6, 10),
      cache(`collecte-tranche-1-complete-${J}-${"b".repeat(40)}-111`, 6, 12),
    ];
    expect(evaluer(jour(4, 11, 0), autre, [jour(4, 4, 0)]).raison).toBe("Les trois départs du jour ont déjà commencé.");
    const perdue = [
      depart(1, 4, 12),
      depart(2, 7, 0),
      depart(3, 9, 0),
      gardee[2] as { key: string; createdAt: string },
    ];
    expect(evaluer(jour(4, 11, 0), perdue, [jour(4, 4, 0)]).raison).toBe(
      "Les trois départs du jour ont déjà commencé.",
    );
  });

  it("never reads the marks of another day, and counts no mark of a second half as a start of the day", () => {
    const hier = { key: "collecte-commencee-2026-12-03-9", createdAt: "2026-12-03T05:00:00.000Z" };
    const r = evaluer(
      jour(4, 9, 0),
      [hier, hier, hier, depart(1, 4, 12), seconde(1, 6, 0), seconde(2, 8, 0)],
      [jour(4, 4, 0)],
    );
    expect(r.possible).toBe(true);
  });

  it("is the same rule as the clock's: a start the clock would make is a start that remains possible", () => {
    // From 00:00 to 17:45, with the last run 180 minutes behind and no mark: the clock starts, and the rule says possible.
    for (const [h, m] of [
      [7, 0],
      [12, 15],
      [17, 45],
    ] as const) {
      const maintenant = jour(4, h, m);
      const runs = [run({ cree: maintenant - 180 * M })];
      expect(collecteARelancer(maintenant, runs, "2026-12-03")).toBe(true);
      expect(evaluer(maintenant, [depart(1, h - 2, 50)], [maintenant - 180 * M]).possible).toBe(true);
    }
    // After 17:45, neither.
    const maintenant = jour(4, 18, 0);
    expect(collecteARelancer(maintenant, [run({ cree: maintenant - 180 * M })], "2026-12-03")).toBe(false);
    expect(evaluer(maintenant, [depart(1, 15, 0)], [maintenant - 180 * M]).possible).toBe(false);
  });
});

describe("the runs it starts again", () => {
  it("starts the collection GitHub skipped, 45 minutes after its time, from « main », as the schedule would", () => {
    const r = aRelancer(jour(2, 4, 5), lus({ "collecte.yml": [run({ cree: jour(1, 5, 46) })] }));
    expect(r).toContainEqual({ fichier: "collecte.yml", depart: jour(2, 3, 17), entrees: {} });
    // Not before 45 minutes: GitHub is often late.
    expect(fichiersDe(aRelancer(jour(2, 3, 55), lus({})))).not.toContain("collecte.yml");
  });

  it("never starts a second measurement in a day, nor one while one runs or waits", () => {
    const fait = lus({ "collecte.yml": [run({ cree: jour(2, 3, 20) })] });
    expect(fichiersDe(aRelancer(jour(2, 10, 35), fait))).not.toContain("collecte.yml");
    const enCours = lus({
      "collecte.yml": [run({ cree: jour(2, 2, 0), statut: "in_progress", conclusion: null })],
    });
    expect(fichiersDe(aRelancer(jour(2, 4, 5), enCours))).not.toContain("collecte.yml");
    const enAttente = lus({
      "collecte.yml": [run({ cree: jour(2, 3, 30), statut: "queued", conclusion: null })],
    });
    expect(fichiersDe(aRelancer(jour(2, 10, 35), enAttente))).not.toContain("collecte.yml");
    // The rule itself: a run today that ended well, or that runs, is the day's measurement.
    expect(fichiersDe(aRelancer(jour(2, 16, 5), fait))).not.toContain("collecte.yml");
  });

  it("starts the day's second chance when the first collection failed and GitHub skipped the next", () => {
    const echec = lus({ "collecte.yml": [run({ cree: jour(2, 3, 20), conclusion: "failure" })] });
    expect(aRelancer(jour(2, 10, 35), echec)).toContainEqual({
      fichier: "collecte.yml",
      depart: jour(2, 9, 47),
      entrees: {},
    });
  });

  it("never counts a pull request's trial as the day's run, and never starts a collection while a trial measures", () => {
    // A trial that ended neither covers the time nor makes the day done.
    const essaiFini = lus({ "collecte.yml": [run({ cree: jour(2, 3, 30), evenement: "pull_request" })] });
    expect(fichiersDe(aRelancer(jour(2, 4, 5), essaiFini))).toContain("collecte.yml");
    // A trial that runs or waits: never two measurements at once (B.3; the fresh review of PR 17), even 5 h late.
    for (const statut of ["in_progress", "queued"]) {
      const essai = lus({
        "collecte.yml": [run({ cree: jour(2, 5, 20), evenement: "pull_request", statut, conclusion: null })],
      });
      expect(fichiersDe(aRelancer(jour(2, 5, 45), essai)), statut).not.toContain("collecte.yml");
    }
  });

  it("never starts a workflow it could not read, nor the archive when the collection's runs are unknown", () => {
    const sansCollecte = lus();
    sansCollecte.delete("collecte.yml");
    expect(fichiersDe(aRelancer(jour(2, 4, 5), sansCollecte))).not.toContain("collecte.yml");
    expect(fichiersDe(aRelancer(jour(1, 0, 59), sansCollecte))).not.toContain("archives.yml");
  });

  it("leaves a time older than five hours to its next turn", () => {
    expect(fichiersDe(aRelancer(jour(2, 8, 30), lus({})))).not.toContain("collecte.yml");
  });

  it("starts the monthly archive only on the 1st, and only before that day's collection has started", () => {
    expect(fichiersDe(aRelancer(jour(1, 0, 59), lus({})))).toContain("archives.yml");
    const collecteDuPremier = lus({
      "collecte.yml": [run({ cree: jour(1, 0, 40), statut: "in_progress", conclusion: null })],
    });
    expect(fichiersDe(aRelancer(jour(1, 0, 59), collecteDuPremier))).not.toContain("archives.yml");
    // Even a collection that failed: the published state may already be the new month's.
    const echoue = lus({ "collecte.yml": [run({ cree: jour(1, 0, 30), conclusion: "failure" })] });
    expect(fichiersDe(aRelancer(jour(1, 0, 59), echoue))).not.toContain("archives.yml");
    expect(fichiersDe(aRelancer(jour(2, 0, 59), lus({})))).not.toContain("archives.yml");
    // Never while a collection runs: a late run of the month's last day would publish after it (the second fresh review).
    const derniereEnRetard = lus({
      "collecte.yml": [run({ cree: Date.UTC(2026, 10, 30, 20, 17), statut: "in_progress", conclusion: null })],
    });
    expect(fichiersDe(aRelancer(jour(1, 0, 59), derniereEnRetard))).not.toContain("archives.yml");
  });

  it("starts the monthly archive again beside the 1st's collection while it has not published (chantier 6)", () => {
    // The clock starts the collection of the 1st at midnight: the archive's net (00:58 to 05:13) must still hold.
    const veille = "2026-11-30";
    const collecteDuPremier = lus({
      "collecte.yml": [
        run({
          cree: jour(1, 0, 0),
          evenement: "workflow_dispatch",
          parHorloge: true,
          statut: "in_progress",
          conclusion: null,
        }),
      ],
    });
    expect(fichiersDe(aRelancer(jour(1, 1, 0), collecteDuPremier, veille))).toContain("archives.yml");
    expect(fichiersDe(aRelancer(jour(1, 4, 30), collecteDuPremier, veille))).toContain("archives.yml");
    // Published: the state is the new month's, which the archiver refuses.
    expect(fichiersDe(aRelancer(jour(1, 4, 45), collecteDuPremier, "2026-12-01"))).not.toContain("archives.yml");
    // A collection of the month's last day still running would publish after the archive.
    const derniereEnRetard = lus({
      "collecte.yml": [run({ cree: Date.UTC(2026, 10, 30, 20, 17), statut: "in_progress", conclusion: null })],
    });
    expect(fichiersDe(aRelancer(jour(1, 1, 0), derniereEnRetard, veille))).not.toContain("archives.yml");
    // Without the published day, the strict reading: any run of the 1st blocks it.
    expect(fichiersDe(aRelancer(jour(1, 1, 0), collecteDuPremier, null))).not.toContain("archives.yml");
  });

  it("starts the daily deployment as its schedule would (deploying only if the production lags), and never Scorecard", () => {
    const r = aRelancer(jour(2, 20, 10), lus({}));
    expect(r).toContainEqual({ fichier: "deploiement.yml", depart: jour(2, 19, 23), entrees: { rattrapage: "true" } });
    expect(fichiersDe(aRelancer(Date.UTC(2026, 11, 6, 14, 30), lus({})))).not.toContain("scorecard.yml");
  });
});

describe("the late runs it cancels", () => {
  it("cancels GitHub's late run of a time the clock already started again, while the clock's run did not fail", () => {
    const relance = run({
      cree: jour(2, 4, 2),
      evenement: "workflow_dispatch",
      parHorloge: true,
      statut: "in_progress",
      conclusion: null,
    });
    const tardif = run({ cree: jour(2, 5, 46), statut: "queued", conclusion: null });
    expect(aAnnuler(executions({ "collecte.yml": [tardif, relance] }))).toEqual([
      { fichier: "collecte.yml", id: tardif.id },
    ]);
  });

  it("keeps it when the clock's run failed, when no clock's run exists, or when it was for another time", () => {
    const tardif = run({ cree: jour(2, 5, 46), statut: "queued", conclusion: null });
    const echec = run({ cree: jour(2, 4, 2), evenement: "workflow_dispatch", parHorloge: true, conclusion: "failure" });
    expect(aAnnuler(executions({ "collecte.yml": [tardif, echec] }))).toEqual([]);
    expect(aAnnuler(executions({ "collecte.yml": [tardif] }))).toEqual([]);
    const parLaMain = run({
      cree: jour(2, 4, 2),
      evenement: "workflow_dispatch",
      parHorloge: false,
      statut: "in_progress",
      conclusion: null,
    });
    expect(aAnnuler(executions({ "collecte.yml": [tardif, parLaMain] }))).toEqual([]);
    const autreDepart = run({
      cree: jour(2, 10, 32),
      evenement: "workflow_dispatch",
      parHorloge: true,
      statut: "in_progress",
      conclusion: null,
    });
    expect(aAnnuler(executions({ "collecte.yml": [tardif, autreDepart] }))).toEqual([]);
  });

  it("never cuts a late run that has started, and keeps it when the clock's run failed in any way", () => {
    const relance = run({ cree: jour(2, 4, 2), evenement: "workflow_dispatch", parHorloge: true });
    const commence = run({ cree: jour(2, 5, 46), statut: "in_progress", conclusion: null });
    expect(aAnnuler(executions({ "deploiement.yml": [commence, { ...relance, cree: jour(2, 4, 2) }] }))).toEqual([]);
    const tardif = run({ cree: jour(2, 5, 46), statut: "queued", conclusion: null });
    for (const conclusion of ["startup_failure", "timed_out", "cancelled", "failure", "action_required"]) {
      expect(aAnnuler(executions({ "collecte.yml": [tardif, { ...relance, conclusion }] })), conclusion).toEqual([]);
    }
    // The collection: GitHub's late run is cancelled only while the clock's run still runs; a clock's run that ended
    // well may have measured nothing (a refused or a degraded start), and GitHub's run is then the day's second chance.
    const enCours = { ...relance, statut: "in_progress", conclusion: null };
    expect(aAnnuler(executions({ "collecte.yml": [tardif, enCours] }))).toEqual([
      { fichier: "collecte.yml", id: tardif.id },
    ]);
    expect(aAnnuler(executions({ "collecte.yml": [tardif, relance] }))).toEqual([]);
    // Any other workflow keeps the old rule: the clock's run ended well, the late run goes.
    const autreTardif = run({ cree: jour(2, 20, 15), statut: "queued", conclusion: null });
    const autreRelance = run({ cree: jour(2, 19, 25), evenement: "workflow_dispatch", parHorloge: true });
    expect(aAnnuler(executions({ "deploiement.yml": [autreTardif, autreRelance] }))).toEqual([
      { fichier: "deploiement.yml", id: autreTardif.id },
    ]);
  });
});

describe("its e-mails", () => {
  const fin = jour(1, 10, 2);

  it("say the data's age once per outage: after 36 hours, and once more after 72 hours", () => {
    expect(alerteVieille(fin + 35 * H, fin)).toBe(false);
    expect(alerteVieille(fin + 36 * H, fin)).toBe(true);
    expect(alerteVieille(fin + 36 * H + 15 * M, fin)).toBe(false);
    // Not every day: an outage that is known and under repair must not write each morning (C.3).
    expect(alerteVieille(fin + 60 * H + 5 * M, fin)).toBe(false);
    expect(alerteVieille(fin + 72 * H + 5 * M, fin)).toBe(true);
    expect(alerteVieille(fin + 72 * H + 20 * M, fin)).toBe(false);
    expect(alerteVieille(fin + 96 * H, fin)).toBe(false);
    expect(alerteVieille(fin + 40 * H, null)).toBe(false);
    // Exactly two turns of 15 minutes in all, over a week.
    let ecrits = 0;
    for (let t = fin + 36 * H; t < fin + 7 * 24 * H; t += 15 * M) if (alerteVieille(t, fin)) ecrits += 1;
    expect(ecrits).toBe(2);
  });

  it("say what cannot be read (GitHub, the published state) once a day, at 07:00 UTC", () => {
    expect(alerteDuMatin(jour(2, 7, 0))).toBe(true);
    expect(alerteDuMatin(jour(2, 7, 15))).toBe(false);
    expect(alerteDuMatin(jour(2, 8, 0))).toBe(false);
  });

  it("tells the day's delay at 08:00 and at 12:00 UTC, in the first turn of the hour, while the day is not published (B.2)", () => {
    expect(etapeDuRetard(jour(2, 8, 0), "2026-12-01")).toBe("08h");
    expect(etapeDuRetard(jour(2, 8, 14), "2026-12-01")).toBe("08h");
    expect(etapeDuRetard(jour(2, 8, 15), "2026-12-01")).toBeNull();
    expect(etapeDuRetard(jour(2, 12, 0), "2026-12-01")).toBe("12h");
    expect(etapeDuRetard(jour(2, 12, 15), "2026-12-01")).toBeNull();
    // Other hours: nothing, so that each goes once a day.
    for (const heure of [0, 4, 7, 9, 10, 11, 13, 17, 23])
      expect(etapeDuRetard(jour(2, heure, 0), "2026-12-01")).toBeNull();
    // Published today: nothing. A date from the future silences nothing (the careful reading).
    expect(etapeDuRetard(jour(2, 8, 0), "2026-12-02")).toBeNull();
    expect(etapeDuRetard(jour(2, 12, 0), "2026-12-03")).toBe("12h");
    // The published day unknown: nothing here (the morning e-mail of 07:00 says it cannot be read).
    expect(etapeDuRetard(jour(2, 12, 0), null)).toBeNull();
  });
});

describe("one turn against a made-up GitHub", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const cle = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  /** The made-up GitHub's failures: all of its API, the published state's status, the first token requests, a start. */
  type Pannes = {
    enPanne?: boolean;
    etatStatut?: number;
    jetonsRefuses?: number;
    relanceJette?: boolean;
    /** The published day (« AAAA-MM-JJ »), as etat.json says it: absent, the clock keeps the old reading. */
    etatDate?: string;
  };
  const dates: number[] = [];

  function github(runs: Record<string, unknown[]>, finCollecte: string, pannes: Pannes = {}) {
    const appels: { methode: string; adresse: string; corps?: unknown }[] = [];
    let jetonsRefuses = pannes.jetonsRefuses ?? 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (adresse: string, init: RequestInit = {}) => {
        const methode = init.method ?? "GET";
        const corps = typeof init.body === "string" ? JSON.parse(init.body) : undefined;
        appels.push({ methode, adresse, corps });
        const entetes = new Headers(init.headers);
        if (pannes.enPanne && adresse.startsWith("https://api.github.com/")) return new Response("{}", { status: 503 });
        if (adresse.endsWith("/app/installations/42/access_tokens")) {
          if (jetonsRefuses > 0) {
            jetonsRefuses -= 1;
            return new Response("{}", { status: 502 });
          }
          const [tete, charge, signature] = (entetes.get("Authorization") ?? "").replace("Bearer ", "").split(".");
          const valide = verify(
            "sha256",
            Buffer.from(`${tete}.${charge}`),
            publicKey,
            Buffer.from(signature ?? "", "base64url"),
          );
          const contenu = JSON.parse(Buffer.from(charge ?? "", "base64url").toString());
          dates.push(contenu.iat);
          if (!valide || contenu.iss !== "client-exemple") return new Response("{}", { status: 401 });
          return new Response(JSON.stringify({ token: "jeton-exemple" }), { status: 201 });
        }
        if (adresse.startsWith("https://raw.githubusercontent.com/")) {
          const statut = pannes.etatStatut ?? 200;
          if (statut !== 200) return new Response("{}", { status: statut });
          return new Response(JSON.stringify({ date: pannes.etatDate, collecte: { fin: finCollecte } }), {
            status: 200,
          });
        }
        expect(entetes.get("Authorization")).toBe("Bearer jeton-exemple");
        const liste = /\/actions\/workflows\/([a-z-]+\.yml)\/runs\?/.exec(adresse);
        if (liste) {
          expect(decodeURIComponent(adresse)).toMatch(/created=>=\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z/);
          return new Response(JSON.stringify({ workflow_runs: runs[liste[1] ?? ""] ?? [] }), { status: 200 });
        }
        if (/\/dispatches$/.test(adresse)) {
          if (pannes.relanceJette) throw new TypeError("connexion coupée");
          return new Response(null, { status: 204 });
        }
        if (/\/cancel$/.test(adresse)) return new Response(null, { status: 202 });
        return new Response("{}", { status: 404 });
      }),
    );
    return appels;
  }
  const env = (send = vi.fn<Envoi>(async () => ({ messageId: "m" }))) => ({
    APP_CLIENT_ID: "client-exemple",
    INSTALLATION_ID: "42",
    CLE_APPLICATION: cle,
    ALERTE_DESTINATION: ["proprietaire", "example.com"].join("@"),
    ALERTE: { send },
  });
  const gh = (id: number, event: string, created: string, extra: Record<string, unknown> = {}) => ({
    id,
    event,
    status: "completed",
    conclusion: "success",
    created_at: created,
    actor: { login: "sovermap[bot]" },
    triggering_actor: { login: "sovermap[bot]" },
    ...extra,
  });

  it("signs its token, starts the skipped collection from « main », and writes nothing while the data are fresh", async () => {
    const appels = github(
      {
        "collecte.yml": [gh(1, "schedule", "2026-12-01T05:46:00Z")],
        "fraicheur.yml": [gh(2, "schedule", "2026-12-02T00:45:00Z")],
        "indexnow.yml": [gh(3, "schedule", "2026-12-01T23:50:00Z")],
      },
      "2026-12-01T10:01:57Z",
    );
    const send = vi.fn<Envoi>(async () => ({ messageId: "m" }));
    await tour(jour(2, 4, 5), env(send));
    const relances = appels.filter((a) => a.adresse.endsWith("/dispatches"));
    expect(relances).toHaveLength(1);
    expect(relances[0]?.adresse).toContain("/actions/workflows/collecte.yml/dispatches");
    expect(relances[0]?.corps).toEqual({ ref: "main", inputs: {} });
    // Its token: this repository alone, the Actions permission alone; the data's age read first.
    expect(appels[0]?.adresse).toMatch(/^https:\/\/raw\.githubusercontent\.com\//);
    expect(appels.find((a) => a.adresse.endsWith("/access_tokens"))?.corps).toEqual({
      repositories: ["sovermap"],
      permissions: { actions: "write" },
    });
    // A hundred runs a page: a burst of trials never pushes the day's run out of the first page.
    for (const a of appels.filter((x) => x.adresse.includes("/runs?"))) expect(a.adresse).toContain("per_page=100");
    expect(appels.length).toBeLessThanOrEqual(50);
    expect(send).not.toHaveBeenCalled();
  });

  it("starts the collection at the first turn after midnight when the day is not published, and not when it is (B.3)", async () => {
    const sans = github({ "collecte.yml": [] }, "2026-12-01T08:07:00Z", { etatDate: "2026-12-01" });
    await tour(jour(1, 23, 45), env());
    const collecte = (appels: { adresse: string; corps?: unknown }[]) =>
      appels.filter((a) => a.adresse.endsWith("/collecte.yml/dispatches"));
    expect(collecte(sans)).toHaveLength(0);
    const premier = github({ "collecte.yml": [] }, "2026-12-01T08:07:00Z", { etatDate: "2026-12-01" });
    await tour(jour(2, 0, 0), env());
    const relances = collecte(premier);
    expect(relances).toHaveLength(1);
    expect(relances[0]?.corps).toEqual({ ref: "main", inputs: {} });
    // Published today: nothing, whatever the hour.
    const publie = github({ "collecte.yml": [] }, "2026-12-02T08:07:00Z", { etatDate: "2026-12-02" });
    await tour(jour(2, 9, 20), env());
    expect(collecte(publie)).toHaveLength(0);
  });

  it("cancels GitHub's late run that it already replaced", async () => {
    const appels = github(
      {
        "collecte.yml": [
          gh(10, "schedule", "2026-12-02T05:46:00Z", { status: "queued", conclusion: null }),
          gh(9, "workflow_dispatch", "2026-12-02T04:02:00Z", {
            status: "in_progress",
            conclusion: null,
            actor: { login: "sovermap-horloge[bot]" },
            triggering_actor: { login: "sovermap-horloge[bot]" },
          }),
        ],
      },
      "2026-12-01T10:01:57Z",
    );
    await tour(jour(2, 6, 0), env());
    expect(appels.filter((a) => a.adresse.endsWith("/cancel")).map((a) => a.adresse)).toEqual([
      "https://api.github.com/repos/sovermap/sovermap/actions/runs/10/cancel",
    ]);
  });

  it("writes once, at the right turn, when the data are older than 36 hours, even without its key", async () => {
    const appels = github({}, "2026-12-01T10:00:00Z");
    const send = vi.fn<Envoi>(async () => ({ messageId: "m" }));
    await tour(jour(2, 22, 0), { ALERTE_DESTINATION: ["proprietaire", "example.com"].join("@"), ALERTE: { send } });
    expect(appels.every((a) => a.adresse.startsWith("https://raw.githubusercontent.com/"))).toBe(true);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0]).toMatchObject({
      to: ["proprietaire", "example.com"].join("@"),
      from: { email: "alertes@sovermap.com", name: "Sovermap" },
      subject: "Sovermap : les données ont plus de 36 heures",
    });
    await tour(jour(2, 22, 15), { ALERTE_DESTINATION: "x", ALERTE: { send } });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("asks for a line in the issue at 08:00 UTC and writes the e-mail at 12:00 UTC when the day is not published (B.2)", async () => {
    const fraicheur = (appels: { adresse: string; corps?: unknown }[]) =>
      // (the clock also starts a skipped scheduled « Fraîcheur » itself, without input: only the delay lines carry « etape »)
      appels.filter(
        (a) => a.adresse.endsWith("/fraicheur.yml/dispatches") && JSON.stringify(a.corps).includes("etape"),
      );
    const send = vi.fn<Envoi>(async () => ({ messageId: "m" }));
    // 08:00: the line, no e-mail (the e-mail is for 12:00).
    const huit = github({ "collecte.yml": [] }, "2026-12-01T09:00:00Z", { etatDate: "2026-12-01" });
    await tour(jour(2, 8, 0), env(send));
    expect(fraicheur(huit)).toHaveLength(1);
    expect(fraicheur(huit)[0]?.corps).toEqual({ ref: "main", inputs: { etape: "08h" } });
    expect(send).not.toHaveBeenCalled();
    // 12:00: the line again, and the e-mail, with the phrase to paste into the work session.
    const midi = github({ "collecte.yml": [] }, "2026-12-01T09:00:00Z", { etatDate: "2026-12-01" });
    await tour(jour(2, 12, 0), env(send));
    expect(fraicheur(midi)[0]?.corps).toEqual({ ref: "main", inputs: { etape: "12h" } });
    expect(send).toHaveBeenCalledTimes(1);
    const courriel = send.mock.calls[0]?.[0];
    expect(courriel?.subject).toBe("Sovermap : la collecte du jour n'est pas publiée à 12:00 UTC");
    expect(courriel?.text).toContain("le dernier jour publié est le 2026-12-01");
    expect(courriel?.text).toContain("écris : vérifie que tout tourne.");
    // Not at the second turn of the hour, nor when the day is published.
    const trop = github({ "collecte.yml": [] }, "2026-12-01T09:00:00Z", { etatDate: "2026-12-01" });
    await tour(jour(2, 12, 15), env(send));
    expect(fraicheur(trop)).toHaveLength(0);
    const publie = github({ "collecte.yml": [] }, "2026-12-02T04:40:00Z", { etatDate: "2026-12-02" });
    await tour(jour(2, 12, 0), env(send));
    await tour(jour(2, 8, 0), env(send));
    expect(fraicheur(publie)).toHaveLength(0);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("sends the e-mail of 12:00 UTC before any call to GitHub's API, and next to the e-mail of 36 hours when both fall in the turn (B.2)", async () => {
    const send = vi.fn<Envoi>(async () => ({ messageId: "m" }));
    // The data are 36 h 10 min old at 12:00 on the 2nd (the published day is the 30th of November).
    const appels = github({ "collecte.yml": [] }, "2026-11-30T23:50:00Z", { etatDate: "2026-11-30" });
    await tour(jour(2, 12, 0), env(send));
    expect(send.mock.calls.map((c) => c[0]?.subject)).toEqual([
      "Sovermap : les données ont plus de 36 heures",
      "Sovermap : la collecte du jour n'est pas publiée à 12:00 UTC",
    ]);
    const premierAppelApi = vi
      .mocked(fetch)
      .mock.calls.findIndex(([adresse]) => String(adresse).startsWith("https://api.github.com/"));
    expect(premierAppelApi).toBeGreaterThan(-1);
    const ordreDuCourriel = send.mock.invocationCallOrder[1] ?? Infinity;
    expect(ordreDuCourriel).toBeLessThan(vi.mocked(fetch).mock.invocationCallOrder[premierAppelApi] ?? 0);
    expect(appels.length).toBeGreaterThan(0);
  });

  it("writes the e-mail of 12:00 UTC even when GitHub cannot be read, and a lost request never stops the turn (B.2)", async () => {
    const send = vi.fn<Envoi>(async () => ({ messageId: "m" }));
    const panne = github({}, "2026-12-01T09:00:00Z", { enPanne: true, etatDate: "2026-12-01" });
    await tour(jour(2, 12, 0), env(send));
    expect(panne.filter((a) => a.adresse.endsWith("/dispatches"))).toHaveLength(0);
    expect(send.mock.calls.map((c) => c[0]?.subject)).toEqual([
      "Sovermap : la collecte du jour n'est pas publiée à 12:00 UTC",
    ]);
    // A request that never gets an answer: the e-mail goes all the same.
    const coupe = github({ "collecte.yml": [] }, "2026-12-01T09:00:00Z", {
      relanceJette: true,
      etatDate: "2026-12-01",
    });
    await tour(jour(2, 12, 0), env(send));
    expect(
      coupe.filter((a) => a.adresse.endsWith("/fraicheur.yml/dispatches") && JSON.stringify(a.corps).includes("etape")),
    ).toHaveLength(1);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("says once, at 07:00 UTC and after trying twice, that GitHub cannot be read; never at another turn", async () => {
    const appels = github({}, "2026-12-02T05:00:00Z", { enPanne: true });
    const send = vi.fn<Envoi>(async () => ({ messageId: "m" }));
    await tour(jour(2, 7, 0), env(send));
    expect(appels.filter((a) => a.adresse.endsWith("/access_tokens"))).toHaveLength(2);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0]?.subject).toBe("Sovermap : l'horloge ne lit plus GitHub");
    await tour(jour(2, 8, 0), env(send));
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("writes each failed reading of the published state to its log, reads it twice, and says so once at 07:00", async () => {
    const journal = vi.spyOn(console, "log").mockImplementation(() => {});
    const appels = github({}, "2026-12-02T05:00:00Z", { etatStatut: 429 });
    const send = vi.fn<Envoi>(async () => ({ messageId: "m" }));
    await tour(jour(2, 6, 45), env(send));
    expect(appels.filter((a) => a.adresse.startsWith("https://raw.githubusercontent.com/"))).toHaveLength(2);
    expect(journal.mock.calls.flat()).toContain("état publié illisible (essai 2) : HTTP 429");
    expect(send).not.toHaveBeenCalled();
    await tour(jour(2, 7, 0), env(send));
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0]?.subject).toBe("Sovermap : l'horloge ne lit plus l'état publié");
    expect(send.mock.calls[0]?.[0]?.text).toContain("HTTP 429");
  });

  it("writes one e-mail only when neither GitHub nor the published state can be read", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    github({}, "2026-12-02T05:00:00Z", { enPanne: true, etatStatut: 503 });
    const send = vi.fn<Envoi>(async () => ({ messageId: "m" }));
    await tour(jour(2, 7, 0), env(send));
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0]?.subject).toBe("Sovermap : l'horloge ne lit plus GitHub ni l'état publié");
  });

  it("tries again at 07:00 only its token and the runs: a start is sent once, even when its answer is lost", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const manque = { "collecte.yml": [gh(1, "schedule", "2026-12-01T05:46:00Z")] };
    // The first token request fails: the second try reads, and the skipped collection is started once.
    const appels = github(manque, "2026-12-01T10:01:57Z", { jetonsRefuses: 1 });
    const send = vi.fn<Envoi>(async () => ({ messageId: "m" }));
    await tour(jour(2, 7, 0), env(send));
    expect(appels.filter((a) => a.adresse.endsWith("/collecte.yml/dispatches"))).toHaveLength(1);
    expect(send).not.toHaveBeenCalled();
    // A start whose answer is lost is never sent again in the turn, nor an e-mail written about GitHub.
    const perdus = github(manque, "2026-12-01T10:01:57Z", { relanceJette: true });
    await tour(jour(2, 7, 0), env(send));
    expect(perdus.filter((a) => a.adresse.endsWith("/collecte.yml/dispatches"))).toHaveLength(1);
    expect(send).not.toHaveBeenCalled();
  });

  it("dates its token by the clock of the moment, never by the turn's scheduled time (a late turn)", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(jour(2, 4, 20));
    github({}, "2026-12-01T10:01:57Z");
    dates.length = 0;
    await tour(jour(2, 4, 0), env());
    expect(dates).toEqual([Math.floor(jour(2, 4, 20) / 1000) - 60]);
  });

  it("writes one trial e-mail in the turn of the hour its deployment names, and no other", async () => {
    github({}, "2026-12-02T05:00:00Z");
    const send = vi.fn<Envoi>(async () => ({ messageId: "m" }));
    const base = { ALERTE_DESTINATION: ["proprietaire", "example.com"].join("@"), ALERTE: { send } };
    await tour(jour(2, 1, 0), { ...base, ESSAI_COURRIEL: "2026-12-02T01" });
    await tour(jour(2, 1, 15), { ...base, ESSAI_COURRIEL: "2026-12-02T01" });
    await tour(jour(2, 2, 0), { ...base, ESSAI_COURRIEL: "2026-12-02T01" });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0]).toMatchObject({ subject: "Sovermap : essai de l'horloge" });
  });

  it("is deployed by tools that touch its own Worker only, never the list of the account's Workers", () => {
    // (garde-main.mjs only reads git: it calls no API of Cloudflare, and has its own tests below)
    for (const f of readdirSync("scripts/horloge").filter((x) => x.endsWith(".mjs") && x !== "garde-main.mjs")) {
      const code = readFileSync(`scripts/horloge/${f}`, "utf8");
      const appels = code.match(/workers\/[a-z]+[^`"'\s]*/g) ?? [];
      expect(appels.length, f).toBeGreaterThan(0);
      for (const a of appels) expect(a, f).toMatch(/^workers\/scripts\/\$\{NOM\}/);
      expect(code, f).toContain('const NOM = "sovermap-horloge";');
      const instructions = code
        .split("\n")
        .filter((l) => !l.trim().startsWith("//"))
        .join("\n");
      expect(instructions, f).not.toMatch(/wrangler/i);
    }
  });

  it("holds no address, no account identifier and no secret in its code", () => {
    for (const f of ["horloge/worker.mjs", "horloge/horaires.mjs"]) {
      const code = readFileSync(f, "utf8");
      expect(code.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? [], f).toEqual(
        f === "horloge/worker.mjs" ? ["alertes@sovermap.com"] : [],
      );
      expect(code, f).not.toMatch(/\b[0-9a-f]{32}\b/);
      expect(code, f).not.toMatch(/BEGIN [A-Z ]*PRIVATE KEY/);
    }
  });
});

describe("the guard of the clock's deployment (chantier 6, B.3)", () => {
  const SHA = "a".repeat(40);
  /** A made-up git: each answer by its arguments; an Error is thrown; an unknown call throws too. */
  const faux =
    (reponses: Record<string, string | Error>) =>
    (...arguments_: string[]) => {
      const reponse = reponses[arguments_.join(" ")];
      if (reponse === undefined) throw new Error(`appel inattendu : ${arguments_.join(" ")}`);
      if (reponse instanceof Error) throw reponse;
      return reponse;
    };
  const sain = {
    "rev-parse --abbrev-ref HEAD": "main",
    "fetch --quiet origin main": "",
    "rev-parse HEAD": SHA,
    "rev-parse origin/main": SHA,
    "status --porcelain -- horloge": "",
  };

  it("lets main, at the tip of origin/main and clean, through", () => {
    expect(refusDeploiement(faux(sain))).toBeNull();
  });

  it("refuses any other branch, a main behind origin/main, unsaved changes, and any git failure", () => {
    expect(refusDeploiement(faux({ ...sain, "rev-parse --abbrev-ref HEAD": "feat/c5-horloge" }))).toMatch(/pas main/);
    expect(refusDeploiement(faux({ ...sain, "rev-parse --abbrev-ref HEAD": "HEAD" }))).toMatch(/pas main/);
    expect(refusDeploiement(faux({ ...sain, "rev-parse origin/main": "b".repeat(40) }))).toMatch(
      /au bout de origin\/main/,
    );
    expect(refusDeploiement(faux({ ...sain, "status --porcelain -- horloge": " M horloge/worker.mjs" }))).toMatch(
      /changements non enregistrés/,
    );
    expect(refusDeploiement(faux({ ...sain, "fetch --quiet origin main": new Error("réseau") }))).toMatch(
      /git ne répond pas/,
    );
    expect(refusDeploiement(faux({}))).toMatch(/git ne répond pas/);
  });
});

describe("the day's delay in the workflow « Fraîcheur » (chantier 6, B.2)", () => {
  const fraicheur = readFileSync(".github/workflows/fraicheur.yml", "utf8");
  const debut = fraicheur.indexOf("\n  retard-du-jour:\n");
  const tache = fraicheur.slice(debut, fraicheur.indexOf("\n  entretien:\n", debut));

  it("takes the clock's stage as an input, through an environment variable, and refuses any other value", () => {
    expect(debut).toBeGreaterThan(0);
    expect(fraicheur).toMatch(/\n {6}etape:\n {8}description: [^\n]*\n {8}type: string\n {8}default: ""\n/);
    expect(tache).toContain("ETAPE: ${{ github.event_name == 'workflow_dispatch' && inputs.etape || '' }}");
    // Never an expression in the script: the input reaches it by the environment only.
    const script = tache.slice(tache.indexOf("- run: |"));
    expect(script).not.toContain("${{");
    expect(script).toContain('case "$ETAPE" in "" | 08h | 12h) ;;');
  });

  it("has the right to issues only, writes no e-mail, and closes the issue once a day from its own day is published", () => {
    expect(tache).toMatch(/permissions:\n {6}contents: read\n {6}issues: write(?: #[^\n]*)?\n/);
    expect(tache).not.toMatch(/uses: |secrets\./);
    expect(tache).toContain('titre="Collecte du jour en retard"');
    expect(tache).toContain(`grep -Eq '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' && [[ ! "$publie" < "$cree" ]]; then`);
    expect(tache).toContain('gh issue lock "$1"');
  });
});
