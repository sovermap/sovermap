// Tests of the formats (DESIGN.md § 6): in French, narrow no-break spaces, decimal comma, dates and UTC times; in English,
// commas between thousands, a decimal point, « % » glued to its number, dates in words, never cut.
import { describe, expect, it } from "vitest";
import {
  dateEn,
  dateEnCourte,
  dateFr,
  dateFrDite,
  formats,
  heureFrDite,
  heureUtc,
  minutes,
  minutesEn,
  nombre,
  nombreEn,
  pourcent,
  pourcentEn,
} from "@/lib/i18n/format";

const INSECABLE = String.fromCharCode(0xa0);

describe("the English formats", () => {
  it("writes numbers with a comma between thousands and a decimal point, and « % » glued to its number", () => {
    expect(nombreEn(1435)).toBe("1,435");
    expect(nombreEn(101827)).toBe("101,827");
    expect(nombreEn(0.054, 3)).toBe("0.054");
    expect(pourcentEn(7, 1)).toBe("7.0%");
    expect(pourcentEn(37.25)).toBe("37.25%");
    expect(minutesEn(189)).toBe(`189${INSECABLE}min`);
  });

  it("writes the UTC day in words, never cut, and never an unreadable value", () => {
    expect(dateEn("2026-11-21")).toBe(`21${INSECABLE}November${INSECABLE}2026`);
    expect(dateEn("2026-11-21T23:59:59.000Z")).toBe(`21${INSECABLE}November${INSECABLE}2026`);
    expect(dateEn("2026-01-05")).toBe(`5${INSECABLE}January${INSECABLE}2026`);
    expect(dateEn("hier")).toBe("");
    // For a narrow column (the last seven days of the Quality page on a small phone).
    expect(dateEnCourte("2026-12-14")).toBe(`14${INSECABLE}Dec${INSECABLE}2026`);
    expect(dateEnCourte("hier")).toBe("");
  });

  it("writes the days as Intl does, for every day from 2020 to 2035 (the months are written in the code, not built by Intl)", () => {
    const intl = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    for (let t = Date.UTC(2020, 0, 1); t < Date.UTC(2036, 0, 1); t += 86_400_000) {
      const d = new Date(t);
      expect(dateEn(d.toISOString().slice(0, 10))).toBe(intl.format(d).replace(/\s/g, INSECABLE));
    }
  });

  it("gives each language its formats, the French ones unchanged", () => {
    expect(formats("fr").nombre(1435)).toBe(nombre(1435));
    expect(formats("fr").pourcent(7, 1)).toBe(pourcent(7, 1));
    expect(formats("fr").date("2026-11-21")).toBe("21/11/2026");
    expect(formats("en").nombre(1435)).toBe("1,435");
    expect(formats("en").pourcent(7, 1)).toBe("7.0%");
    expect(formats("en").date("2026-11-21")).toBe(dateEn("2026-11-21"));
    expect(formats("en").heureDite("2026-11-21T21:18:08.728Z")).toBe("21:18");
  });

  it("writes in words the days and the small numbers of a sentence", () => {
    expect(formats("fr").dateDite("2026-11-21")).toBe(`21${INSECABLE}novembre${INSECABLE}2026`);
    expect(formats("fr").heureDite("2026-11-21T21:18:08.728Z")).toBe(`21${INSECABLE}h${INSECABLE}18`);
    expect(formats("en").dateDite("2026-11-21")).toBe(dateEn("2026-11-21"));
    for (const [langue, un, neuf] of [
      ["fr", "un", "neuf"],
      ["en", "one", "nine"],
    ] as const) {
      const { nombreDit, nombre: enChiffres } = formats(langue);
      expect([1, 9, 10, 1435].map(nombreDit)).toEqual([un, neuf, "10", enChiffres(1435)]);
    }
  });
});

describe("from one day to another, in a sentence", () => {
  const dit = (langue: "fr" | "en", debut: string, fin: string) =>
    formats(langue).intervalleDit(debut, fin).replaceAll(INSECABLE, " ");

  it("says once the month and the year that the two days share", () => {
    expect(dit("fr", "2026-12-11", "2026-12-23")).toBe("du 11 au 23 décembre 2026");
    expect(dit("en", "2026-12-11", "2026-12-23")).toBe("from 11 to 23 December 2026");
    expect(dit("fr", "2027-01-01", "2027-01-03")).toBe("du 1er au 3 janvier 2027");
    expect(dit("fr", "2026-11-28", "2026-12-23")).toBe("du 28 novembre au 23 décembre 2026");
    expect(dit("en", "2026-11-28", "2026-12-23")).toBe("from 28 November to 23 December 2026");
  });

  it("writes both days in full in two different years, the same month included", () => {
    expect(dit("fr", "2026-12-30", "2027-01-02")).toBe("du 30 décembre 2026 au 2 janvier 2027");
    expect(dit("en", "2026-12-11", "2027-12-23")).toBe("from 11 December 2026 to 23 December 2027");
  });

  it("never cuts a day, and never writes an unreadable one", () => {
    expect(formats("fr").intervalleDit("2026-12-11", "2026-12-23").split(" ")).toHaveLength(2);
    expect(dit("fr", "hier", "2026-12-23")).toBe("");
    expect(dit("en", "2026-12-11", "")).toBe("");
  });
});

const FINE = " ";

describe("the French formats", () => {
  it("writes numbers with a narrow no-break space between thousands and a decimal comma", () => {
    expect(nombre(101827)).toBe(`101${FINE}827`);
    expect(nombre(0.054, 3)).toBe("0,054");
    expect(nombre(41720)).not.toMatch(/[  ]/);
  });

  it("keeps « % » and a unit with their number", () => {
    expect(pourcent(1.11)).toBe(`1,11${FINE}%`);
    expect(pourcent(100, 0)).toBe(`100${FINE}%`);
    expect(minutes(189)).toBe(`189${FINE}min`);
  });

  it("writes the UTC day in full words for a sentence, with « 1er », and the hour as French says it", () => {
    expect(dateFrDite("2026-11-21T23:59:59.000Z")).toBe(`21${INSECABLE}novembre${INSECABLE}2026`);
    expect(dateFrDite("2027-01-01")).toBe(`1er${INSECABLE}janvier${INSECABLE}2027`);
    expect(dateFrDite("2026-08-31")).toBe(`31${INSECABLE}août${INSECABLE}2026`);
    expect(dateFrDite("hier")).toBe("");
    expect(heureFrDite("2026-11-21T09:04:08.728Z")).toBe(`9${INSECABLE}h${INSECABLE}04`);
    expect(heureFrDite("")).toBe("");
    const intl = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    for (let t = Date.UTC(2026, 0, 2); t < Date.UTC(2028, 0, 1); t += 86_400_000) {
      const d = new Date(t);
      expect(dateFrDite(d.toISOString().slice(0, 10)).replace("1er ", `1${INSECABLE}`)).toBe(
        intl.format(d).replace(/^1er/, "1").replace(/\s/g, INSECABLE),
      );
    }
  });

  it("writes the UTC day as 21/11/2026, and the UTC time, never an unreadable value", () => {
    expect(dateFr("2026-11-21")).toBe("21/11/2026");
    expect(dateFr("2026-11-21T23:59:59.000Z")).toBe("21/11/2026");
    expect(heureUtc("2026-11-21T21:18:08.728Z")).toBe("21:18");
    expect(dateFr("hier")).toBe("");
    expect(heureUtc("")).toBe("");
  });
});
