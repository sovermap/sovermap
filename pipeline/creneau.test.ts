// A pull request's trial never measures during, or around the start of, a day's collection.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { COLLECTE_DEBUT_MINUTES } from "../horloge/horaires.mjs";
import {
  creneauEssaiLibre,
  DEPART_HORLOGE_MINUTES,
  DEPARTS_MINUTES,
  MARGE_AVANT_MINUTES,
  MARGE_SUITE_MINUTES,
} from "./creneau";

const a = (heure: string) => new Date(`2026-11-22T${heure}:00Z`);

describe("the slot of a trial", () => {
  it("knows the very times the workflow schedules (collecte.yml's cron lines)", () => {
    const workflow = readFileSync(".github/workflows/collecte.yml", "utf8");
    const departs = [...workflow.matchAll(/- cron: "(\d+) (\d+) \* \* \*"/g)].map(
      ([, minute = "", heure = ""]) => Number(heure) * 60 + Number(minute),
    );
    expect(departs.sort((x, y) => x - y)).toEqual([...DEPARTS_MINUTES].sort((x, y) => x - y));
    // And the clock's own first start of the day.
    expect(DEPART_HORLOGE_MINUTES).toBe(COLLECTE_DEBUT_MINUTES);
  });

  it("is free far from the day's collections, and never while one runs or waits", () => {
    expect(creneauEssaiLibre(a("12:30"), 0)).toBe(true);
    expect(creneauEssaiLibre(a("12:30"), 1)).toBe(false);
  });

  it("is closed 100 minutes before 00:00, 03:17, 09:47 and 15:17 UTC and 120 minutes after (a scheduled run may start late)", () => {
    for (const heure of ["22:20", "23:59", "00:00", "01:36", "01:37", "03:00", "03:17", "04:17", "05:17", "08:07"]) {
      expect(creneauEssaiLibre(a(heure), 0), heure).toBe(false);
    }
    for (const heure of ["09:47", "11:47", "13:37", "17:17"]) expect(creneauEssaiLibre(a(heure), 0), heure).toBe(false);
    for (const heure of ["05:18", "08:06", "11:48", "13:36", "17:18", "22:19"]) {
      expect(creneauEssaiLibre(a(heure), 0), heure).toBe(true);
    }
  });

  it("never refuses halfway a trial that started in its slot, and ends it before the next collection", () => {
    const workflow = readFileSync(".github/workflows/collecte.yml", "utf8");
    const [premiere = 0, seconde = 0, assemblage = 0] = [...workflow.matchAll(/pull_request' && (\d+) \|\|/g)].map(
      (m) => Number(m[1]),
    );
    expect(MARGE_SUITE_MINUTES).toBe(seconde + assemblage);
    const minuit = a("00:00").getTime();
    const departs = [DEPART_HORLOGE_MINUTES, ...DEPARTS_MINUTES, 1440 + DEPART_HORLOGE_MINUTES];
    let libres = 0;
    for (let minute = 0; minute < 1440; minute += 1) {
      if (!creneauEssaiLibre(new Date(minuit + minute * 60_000), 0)) continue;
      libres += 1;
      for (let duree = 0; duree <= premiere; duree += 1) {
        const suite = minute + duree;
        const instant = new Date(minuit + suite * 60_000);
        expect(creneauEssaiLibre(instant, 0, undefined, MARGE_SUITE_MINUTES), `${minute} + ${duree}`).toBe(true);
        // A collection of the day that runs stops the second half all the same.
        expect(creneauEssaiLibre(instant, 1, undefined, MARGE_SUITE_MINUTES)).toBe(false);
        expect(departs.some((d) => d >= suite && d < suite + seconde + assemblage)).toBe(false);
      }
    }
    // Free: 05:18 to 08:06, 11:48 to 13:36, 17:18 to 22:19.
    expect(libres).toBe(169 + 109 + 302);
  });

  it("counts the distance across midnight", () => {
    // A scheduled time at 00:05: closed from 22:25 to 02:05, free at 22:24 and 02:06.
    expect(["22:24", "22:25", "23:59", "00:00", "02:05", "02:06"].map((h) => creneauEssaiLibre(a(h), 0, [5]))).toEqual([
      true,
      false,
      false,
      false,
      false,
      true,
    ]);
  });

  it("keeps the margin before a collection at least as long as a trial may last: its three jobs (collecte.yml)", () => {
    const workflow = readFileSync(".github/workflows/collecte.yml", "utf8");
    const limites = [...workflow.matchAll(/pull_request' && (\d+) \|\|/g)].map((m) => Number(m[1]));
    expect(limites).toHaveLength(3);
    expect(MARGE_AVANT_MINUTES).toBeGreaterThanOrEqual(limites.reduce((a, b) => a + b, 0));
  });
});
