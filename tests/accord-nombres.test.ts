// A count agrees with its number, in both languages (« 1 domaines » was seen on the globe).
import { describe, expect, it } from "vitest";
import { NAVIGATEUR_EN, NAVIGATEUR_FR } from "@/lib/i18n/navigateur";

describe("the figure of a country on the globe", () => {
  it("agrees with its number, in both languages", () => {
    expect(NAVIGATEUR_FR.globe.survol("Japon", "1", "hors UE")).toMatch(/\s1\sdomaine,/);
    expect(NAVIGATEUR_FR.globe.etiquette("Japon", "2")).toMatch(/\sdomaines$/);
    expect(NAVIGATEUR_EN.globe.survol("Japan", "1", "outside the EU")).toMatch(/\s1\sdomain,/);
    expect(NAVIGATEUR_EN.globe.etiquette("Japan", "437")).toMatch(/\sdomains$/);
  });
});
