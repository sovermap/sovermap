// A whole year without anybody, played in a few seconds: the clock's real rules (horloge/horaires.mjs), turn after turn of
// a quarter of an hour, against a made-up GitHub that forgets its schedules or starts them hours late, a collection that
// fails or finds a degraded path, a workflow turned off, a leap day, the two changes of the clocks, the first of each
// month, the rotation of the data and every deadline the checks warn of. What tests/horloge.test.ts proves case by case is
// proved here over time: no day is lost by itself, no measurement is ever doubled, and what only a person can do is
// told in time. No network, no timer.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  aAnnuler,
  aReactiver,
  aRelancer,
  COLLECTE_DEPARTS_MAX,
  dernierDepart,
  ETAT_INACTIVITE,
  etapeDuRetard,
  type Execution,
  HORAIRES,
  lire,
  tombe,
  TOUR_MINUTES,
} from "../horloge/horaires.mjs";
import { creneauEssaiLibre } from "../pipeline/creneau";
import {
  alertesEcheances,
  certificatAlerte,
  deploiementTropAncien,
  DUREE_SECURITY_TXT_JOURS,
  echeanceDuTitulaire,
  moisArchive,
  niveauDomaine,
} from "../scripts/controle/regles.mjs";
import { ECART_MIN_JOURS, rotationNecessaire } from "../scripts/entretien/rotation-donnees.mjs";

const M = 60_000;
const H = 60 * M;
const JOUR = 24 * H;
const COLLECTE = "collecte.yml";
const date = (t: number) => new Date(t).toISOString().slice(0, 10);

/** What one run of the collection does: how long it lasts, and whether it publishes the day. */
type Mesure = { minutes: number; publie: boolean };
type Regles = {
  /** How late GitHub starts a scheduled run (minutes), or null when it forgets it. */
  retard: (fichier: string, prevu: number) => number | null;
  /** What the n-th run (from 1) of the collection of that day does. */
  mesure: (jour: string, n: number) => Mesure;
  /** The workflows GitHub turns off on that day. */
  eteints?: (jour: string) => readonly string[];
};
type Passage = Execution & { fichier: string; fin: number; effet?: () => void };

const NORMALE: Mesure = { minutes: 280, publie: true };
const OUBLI = () => null;

/**
 * The scheduled times of every workflow between two instants (the second left out), as GitHub reads the « cron » lines.
 * The rotation's second line is left out: its Monday reading of the key is GitHub's alone, half an hour after the daily
 * decision the clock makes up for (a forgotten one waits a week; docs/rotation-donnees.md).
 */
function prevusEntre(de: number, a: number): [string, number][] {
  const heure = Math.floor(de / H) * H;
  return HORAIRES.flatMap((h) =>
    (h.fichier === "rotation.yml" ? h.crons.slice(0, 1) : h.crons)
      .map((c): [string, number, string] => [h.fichier, heure + lire(c).minute * M, c])
      .filter(([, t, c]) => t >= de && t < a && tombe(c, t))
      .map(([fichier, t]): [string, number] => [fichier, t]),
  );
}

/** Plays the days from `debut` (UTC midnight) on; every quarter of an hour, one turn of the clock. */
function vivre(debut: number, jours: number, r: Regles) {
  let prochain = 1;
  const passages: Passage[] = [];
  const enRetard: { t: number; lancer: () => void }[] = [];
  const publies = new Map<string, number>();
  const etapes: string[] = [];
  const actifs = new Set(HORAIRES.map((h) => h.fichier));
  let publie = date(debut - JOUR);
  let doubles = 0;
  let recents: Passage[] = [];
  const enCours = (fichier: string) => recents.find((p) => p.fichier === fichier && p.statut === "in_progress");

  const lancer = (fichier: string, t: number, parHorloge: boolean) => {
    const p: Passage = {
      id: prochain++,
      fichier,
      evenement: parHorloge ? "workflow_dispatch" : "schedule",
      statut: "in_progress",
      conclusion: null,
      cree: t,
      parHorloge,
      fin: t + 5 * M,
    };
    if (fichier === COLLECTE) {
      // The concurrency group of a day: a second run waits, it never measures beside the first.
      if (enCours(COLLECTE) !== undefined) p.statut = "queued";
      else commencer(p, t);
    }
    passages.push(p);
    recents.push(p);
  };
  // The workflow's own « jour » step: a published day is refused at once; otherwise it measures.
  function commencer(p: Passage, t: number) {
    p.statut = "in_progress";
    const jour = date(t);
    if (publie === jour) {
      p.fin = t + M;
      return;
    }
    const n = passages.filter((q) => q.fichier === COLLECTE && date(q.cree) === jour && q.effet !== undefined).length;
    const m = r.mesure(jour, n + 1);
    p.fin = t + m.minutes * M;
    p.effet = () => {
      p.conclusion = m.publie ? "success" : "failure";
      if (!m.publie) return;
      if (publies.has(jour)) doubles += 1;
      publies.set(jour, p.fin);
      publie = jour;
    };
  }

  for (let t = debut; t < debut + jours * JOUR; t += TOUR_MINUTES * M) {
    for (const p of recents) {
      if (p.statut !== "in_progress" || p.fin > t) continue;
      p.statut = "completed";
      p.conclusion = "success";
      p.dureeMs = p.fin - p.cree;
      p.effet?.();
    }
    const attend = recents.find((p) => p.fichier === COLLECTE && p.statut === "queued");
    if (attend !== undefined && enCours(COLLECTE) === undefined) commencer(attend, t);
    recents = recents.filter((p) => p.statut !== "completed" || p.cree > t - 1.5 * JOUR);

    if (t % JOUR === 0) for (const f of r.eteints?.(date(t)) ?? []) actifs.delete(f);
    // GitHub's own scheduler over this quarter of an hour.
    for (const [fichier, prevu] of prevusEntre(t, t + TOUR_MINUTES * M)) {
      const retard = actifs.has(fichier) ? r.retard(fichier, prevu) : null;
      if (retard !== null)
        enRetard.push({ t: prevu + retard * M, lancer: () => lancer(fichier, prevu + retard * M, false) });
    }
    for (const e of enRetard.splice(0)) {
      if (e.t <= t) e.lancer();
      else enRetard.push(e);
    }

    // The clock's turn, in the order of horloge/worker.mjs.
    const liste = HORAIRES.map((h, id) => ({
      id,
      path: `.github/workflows/${h.fichier}`,
      state: actifs.has(h.fichier) ? "active" : ETAT_INACTIVITE,
    }));
    for (const w of aReactiver(liste)) actifs.add(w.fichier);
    const lues = new Map<string, Execution[]>(
      HORAIRES.filter((h) => h.relance).map((h) => [h.fichier, recents.filter((p) => p.fichier === h.fichier)]),
    );
    const etape = etapeDuRetard(t, publie);
    if (etape !== null) etapes.push(`${date(t)} ${etape}`);
    for (const a of aAnnuler(lues)) {
      const p = recents.find((q) => q.id === a.id);
      if (p !== undefined) Object.assign(p, { statut: "completed", conclusion: "cancelled", dureeMs: t - p.cree });
    }
    for (const x of aRelancer(t, lues, publie)) if (actifs.has(x.fichier)) lancer(x.fichier, t, true);
  }
  return { passages, publies, etapes, doubles };
}

/** Chance that is the same at every run of the test (mulberry32). */
function hasard(graine: number) {
  let a = graine;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DEBUT = Date.UTC(2028, 0, 1);
const TOUS = Array.from({ length: 366 }, (_, i) => date(DEBUT + i * JOUR));
const duFichier = (passages: Passage[], fichier: string) => passages.filter((p) => p.fichier === fichier);
const parJour = (passages: Passage[]) => {
  const compte = new Map<string, number>();
  for (const p of duFichier(passages, COLLECTE)) compte.set(date(p.cree), (compte.get(date(p.cree)) ?? 0) + 1);
  return compte;
};

describe("a year without anybody: 2028, a leap year", () => {
  it("publishes every day before 05:00 UTC when GitHub's scheduler never starts anything at all", () => {
    const { passages, publies, etapes } = vivre(DEBUT, 366, { retard: OUBLI, mesure: () => NORMALE });
    expect([...publies.keys()]).toEqual(TOUS);
    expect(TOUS).toContain("2028-02-29");
    // Always the same UTC minute: neither a leap day nor the two changes of the clocks (26/03 and 29/10) moves it.
    expect(new Set([...publies.values()].map((t) => t % JOUR))).toEqual(new Set([280 * M]));
    expect(duFichier(passages, COLLECTE)).toHaveLength(366);
    expect(etapes).toEqual([]);
    // The clock alone makes every other schedule run, once each time: nothing lost, nothing twice.
    // What is left out at each end: a schedule of the day before, made up for on the first turns; one of the last hours.
    const fin = DEBUT + 366 * JOUR - 2 * H;
    const prevus = Array.from({ length: (fin - DEBUT) / H }, (_, i) =>
      prevusEntre(DEBUT + i * H, DEBUT + (i + 1) * H),
    ).flat();
    for (const h of HORAIRES.filter((x) => x.relance && x.fichier !== COLLECTE)) {
      const faits = duFichier(passages, h.fichier)
        .map((p) => dernierDepart(h.crons, p.cree - 45 * M) ?? 0)
        .filter((t) => t >= DEBUT && t < fin);
      expect([h.fichier, faits]).toEqual([h.fichier, prevus.filter(([f]) => f === h.fichier).map(([, t]) => t)]);
    }
  });

  it("archives the month that has just ended, twelve times, before the 1st's collection has published", () => {
    const { passages, publies } = vivre(DEBUT, 366, { retard: OUBLI, mesure: () => NORMALE });
    const archives = duFichier(passages, "archives.yml");
    expect(archives.map((p) => moisArchive(new Date(p.cree)))).toEqual([
      "2027-12",
      ...Array.from({ length: 11 }, (_, i) => `2028-${String(i + 1).padStart(2, "0")}`),
    ]);
    for (const a of archives) expect(a.cree).toBeLessThan(publies.get(date(a.cree)) ?? 0);
  });

  it("measures each day once when GitHub starts its schedules hours late, or forgets some of them", () => {
    const de = hasard(20281225);
    const { passages, publies, doubles } = vivre(DEBUT, 366, {
      retard: () => (de() < 0.3 ? null : Math.floor(de() * 9 * 60)),
      mesure: () => NORMALE,
    });
    expect([...publies.keys()]).toEqual(TOUS);
    expect(doubles).toBe(0);
    expect(duFichier(passages, COLLECTE).filter((p) => p.effet !== undefined)).toHaveLength(366);
    expect(Math.max(...parJour(passages).values())).toBeLessThanOrEqual(COLLECTE_DEPARTS_MAX);
  });

  it("mends the same day a collection that fails once or twice, and says a lost day at 08:00 and 12:00", () => {
    const de = hasard(7);
    // Of a hundred days: ten fail once, four twice, one is lost whole (GitHub or the resolvers down all day).
    const sort = new Map(TOUS.map((j) => [j, de()] as const));
    const echecs = (j: string) => {
      const x = sort.get(j) ?? 1;
      return x < 0.01 ? Number.POSITIVE_INFINITY : x < 0.05 ? 2 : x < 0.15 ? 1 : 0;
    };
    const { passages, publies, etapes, doubles } = vivre(DEBUT, 366, {
      retard: OUBLI,
      mesure: (j, n) => (n <= echecs(j) ? { minutes: 150, publie: false } : NORMALE),
    });
    const perdus = TOUS.filter((j) => echecs(j) === Number.POSITIVE_INFINITY);
    expect(perdus.length).toBeGreaterThan(0);
    expect(TOUS.filter((j) => !publies.has(j))).toEqual(perdus);
    expect(doubles).toBe(0);
    // One failure: published by noon; two: by the evening, never past midnight.
    for (const [j, fin] of publies) {
      const heure = (fin - Date.parse(`${j}T00:00:00Z`)) / H;
      expect([j, heure < [5, 8, 12][echecs(j)]!]).toEqual([j, true]);
    }
    for (const j of perdus) expect(etapes.filter((e) => e.startsWith(j))).toEqual([`${j} 08h`, `${j} 12h`]);
    expect(Math.max(...parJour(passages).values())).toBeLessThanOrEqual(COLLECTE_DEPARTS_MAX);
  });

  it("loses no day when GitHub turns every workflow off for inactivity, six times a year", () => {
    const eteints = HORAIRES.map((h) => h.fichier);
    const { publies } = vivre(DEBUT, 366, {
      retard: OUBLI,
      mesure: () => NORMALE,
      eteints: (j) => (TOUS.indexOf(j) % 60 === 59 ? eteints : []),
    });
    expect([...publies.keys()]).toEqual(TOUS);
    for (const [j, fin] of publies) expect(fin - Date.parse(`${j}T00:00:00Z`)).toBeLessThanOrEqual(280 * M + H);
  });
});

describe("the rotation of the data over the year", () => {
  it("keeps the repository under half of GitHub's limit, at an hour when nothing else writes, whatever a day weighs", () => {
    const [cron] = HORAIRES.find((h) => h.fichier === "rotation.yml")?.crons ?? [];
    for (const moParJour of [1, 3.2, 8.6]) {
      let mo = 180;
      let derniere = Number.NEGATIVE_INFINITY;
      let plusHaut = 0;
      const ecarts: number[] = [];
      for (let t = DEBUT; t < DEBUT + 366 * JOUR; t += JOUR) {
        mo += moParJour;
        plusHaut = Math.max(plusHaut, mo);
        const instant = dernierDepart([cron ?? ""], t + JOUR - M) ?? 0;
        expect(date(instant)).toBe(date(t));
        expect(creneauEssaiLibre(new Date(instant), 0, undefined, 60)).toBe(true);
        if (!rotationNecessaire({ tailleDepotKo: (mo * 1e6) / 1024 }) || t - derniere < ECART_MIN_JOURS * JOUR)
          continue;
        ecarts.push((t - derniere) / JOUR);
        derniere = t;
        // The state of the day alone (about 60 MB); GitHub may be a week late to give the space back.
        mo = 60;
      }
      expect(plusHaut).toBeLessThan(500);
      expect(Math.min(...ecarts, 366)).toBeGreaterThanOrEqual(ECART_MIN_JOURS);
    }
  });
});

describe("every deadline is told in time by a check that runs by itself", () => {
  const CHAQUE_MOIS = (depuis: number, mois: number) =>
    Array.from({ length: mois }, (_, i) => {
      const d = new Date(depuis);
      return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + i, 2, 20, 23));
    });

  it("says each written deadline at least a month before its end, and stops once it is past", () => {
    const { echeances } = JSON.parse(readFileSync("scripts/controle/echeances.json", "utf8")) as {
      echeances: { id?: string; genre: string; nom: string; fin: string; note: string }[];
    };
    for (const e of echeances) {
      const fin = Date.parse(e.fin);
      const dits = CHAQUE_MOIS(fin - 400 * JOUR, 18).filter((d) => alertesEcheances([e], d).length > 0);
      const [premier] = dits;
      expect([e.nom, premier !== undefined && fin - premier.getTime() >= 30 * JOUR]).toEqual([e.nom, true]);
      expect(dits.at(-1)?.getTime() ?? 0).toBeLessThanOrEqual(fin + 32 * JOUR);
      // Only what a person alone can do writes an e-mail: a token does, the end of Node.js 26 does not.
      const courriels = dits.filter((d) => alertesEcheances([e], d).some(echeanceDuTitulaire));
      expect([e.nom, courriels.length > 0]).toEqual([e.nom, e.genre === "jeton"]);
    }
  });

  it("leaves a certificate, the domain and security.txt alone while they renew themselves, and says it when they do not", () => {
    // A certificate of 90 days, renewed 30 days before its end; then one that nobody renews.
    for (let j = 0; j < 366; j += 1)
      expect(certificatAlerte(new Date(DEBUT + (90 - (j % 60)) * JOUR).toISOString(), new Date(DEBUT))).toBe(false);
    const jusquau = (jours: number) => new Date(DEBUT + jours * JOUR).toISOString();
    expect([21, 19].map((n) => certificatAlerte(jusquau(n), new Date(DEBUT)))).toEqual([false, true]);
    // The domain: a line from 45 days, the first e-mail under 21 days, the last under 7.
    expect([46, 44, 20, 6].map((n) => niveauDomaine(jusquau(n), new Date(DEBUT)))).toEqual([
      "ok",
      "proche",
      "courriel",
      "dernier",
    ]);
    // A production every day writes security.txt again; the check speaks after 25 days without one, 11 months early.
    const ecrit = (joursAvant: number) => jusquau(DUREE_SECURITY_TXT_JOURS - joursAvant);
    expect([1, 24, 26].map((n) => deploiementTropAncien(ecrit(n), new Date(DEBUT)))).toEqual([false, false, true]);
  });
});
