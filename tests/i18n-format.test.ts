// Tests of the formats (DESIGN.md § 6): in French, narrow no-break spaces, decimal comma, dates and UTC times; in English
// (plan K), commas between thousands, a decimal point, « % » glued to its number, dates in words, never cut.
import { describe, expect, it } from "vitest";
import {
  dateEn,
  dateEnCourte,
  dateFr,
  formats,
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
    expect(formats("en").heureUtc("2026-11-21T21:18:08.728Z")).toBe("21:18");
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

  it("writes the UTC day as 21/11/2026, and the UTC time, never an unreadable value", () => {
    expect(dateFr("2026-11-21")).toBe("21/11/2026");
    expect(dateFr("2026-11-21T23:59:59.000Z")).toBe("21/11/2026");
    expect(heureUtc("2026-11-21T21:18:08.728Z")).toBe("21:18");
    expect(dateFr("hier")).toBe("");
    expect(heureUtc("")).toBe("");
  });
});
