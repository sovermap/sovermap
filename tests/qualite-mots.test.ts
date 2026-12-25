// The Quality page says its failures in plain words, never in codes, and shows nothing of how the collection is run
// (no point of measure, no start or end time, no duration); the codes stay in the published data.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { JoursDeCollecte, Sources } from "@/components/qualite/Commun";
import { Details } from "@/components/qualite/Details";
import type { Qualite } from "@/lib/donnees/qualite";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import type { Langue } from "@/lib/i18n/langue";

const CODES = ["SERVFAIL", "TIMEOUT", "REFUSED", "ERREUR", "ZONE_MUETTE", "SOUS_ZONE_MUETTE"] as const;

const qualite = (codes: Record<string, number>): Qualite => ({
  date: "2026-12-11",
  jours: 3,
  collecte: { fin: "2026-12-11T04:40:00.000Z" },
  methode: "0.5",
  couverture: { nomsDeLaListe: 100, nomsMesures: 100, pourcent: 100, domaines: 80, domainesEtat: 50 },
  echecs: { noms: 12, pourcent: 0.1, parCode: codes, pannesConfirmees: 2, pannesPourcent: 0, nonConfirmesPourcent: 0 },
  temoinsConcordants: true,
  sources: [
    { id: "rir-ripencc", fiche: 21, etat: "du jour", date: "2026-12-10T23:12:00.000Z", ageJours: 0 },
    { id: "ripe-aut-num", fiche: 22, etat: "de la semaine", date: "2026-12-06T23:20:00.000Z", ageJours: 4 },
    { id: "iptoasn", fiche: 5, etat: "relevé manuel", date: "2026-12-01T00:00:00.000Z", ageJours: 10 },
  ],
});
const rendu = (langue: Langue, q: Qualite) => renderToStaticMarkup(createElement(Details, { q, langue }));

describe("the Quality page, in plain words", () => {
  const tous = Object.fromEntries(CODES.map((c, i) => [c, i + 1]));
  for (const langue of ["fr", "en"] as const) {
    it(`${langue} : aucun code d'échec n'est écrit sur la page, ni rien de la façon dont la collecte tourne`, () => {
      const html = rendu(langue, qualite(tous));
      expect(html).not.toMatch(/SERVFAIL|TIMEOUT|REFUSED|ERREUR|ZONE_MUETTE|ubuntu|GitHub|UTC/);
      for (const code of CODES) expect(html).toContain(dictionnaire(langue).qualite.echecs.codes[code]);
    });
    it(`${langue} : un code inconnu est dit « autre cause », jamais écrit`, () => {
      const html = rendu(langue, qualite({ NOUVEAU_CODE: 4 }));
      expect(html).not.toContain("NOUVEAU_CODE");
      expect(html).toContain(dictionnaire(langue).qualite.echecs.autreCode);
    });
  }

  describe("the age of a copy, in words", () => {
    // Built on 19/12/2026 at 16:00 UTC: the age is calculated with this time, never read from the state.
    const construction = Date.parse("2026-12-19T16:00:00Z");
    const sources: Qualite["sources"] = [
      { id: "dila", fiche: 4, etat: "du jour", date: "2026-12-19T03:00:00.000Z", ageJours: 0 },
      // The copy of IPtoASN: kept from a survey made on 20/11/2026; the state's own age (3) is out of date and unread.
      { id: "iptoasn", fiche: 18, etat: "de la veille", date: "2026-11-20T00:00:00.000Z", ageJours: 3 },
      { id: "ripe", fiche: 20, etat: "de la semaine", date: "2026-12-18T08:00:00.000Z", ageJours: 1 },
      { id: "autre", fiche: 21, etat: "relevé manuel", date: "2026-12-19T01:00:00.000Z", ageJours: 0 },
      { id: "perdue", fiche: 22, etat: "en échec", date: null, ageJours: null },
    ];
    const copies = [{ id: "secnumcloud", date: "2026-11-24" }];
    const sourcesRendues = (langue: Langue) =>
      renderToStaticMarkup(
        createElement(Sources, {
          q: { ...qualite({}), sources },
          copies,
          maintenant: construction,
          langue,
        }),
      );

    const NBSP = "\u00a0";
    /** The end of a row: the date, level with the name, then the state and the age under it. */
    const ligne = (date: string, etat: string) =>
      `<td role="cell" class="n">${date}</td><td role="cell" class="d">${etat}</td>`;

    it("fr : dit la date et l'âge d'une copie, et laisse une source du jour avec sa seule date", () => {
      const html = sourcesRendues("fr");
      expect(html).toContain(ligne("20/11/2026", `copie datée, il y a 29${NBSP}jours`));
      expect(html).toContain(ligne("18/12/2026", "copie d’hier"));
      expect(html).toContain(ligne("19/12/2026", "copie d’aujourd’hui"));
      expect(html).toContain(ligne("24/11/2026", `copie datée, il y a 25${NBSP}jours`));
      // A source downloaded that day has its state alone, and a source without a date an empty cell.
      expect(html).toContain(ligne("19/12/2026", "téléchargement de cette collecte"));
      expect(html).toContain(ligne("", "en échec"));
    });

    it("en : says the date and the age of a copy in English", () => {
      const html = sourcesRendues("en");
      const { date } = formats("en");
      expect(html).toContain(ligne(date("2026-11-20"), `dated copy, 29${NBSP}days old`));
      expect(html).toMatch(new RegExp(`${date("2026-12-18")}</td><td[^>]*>yesterday’s copy<`));
      expect(html).toContain(ligne(date("2026-12-19"), "today’s copy"));
      expect(html).not.toMatch(/il y a|copie/);
    });

    it("ages with the time of the build: the same state, built a year later", () => {
      const plusTard = renderToStaticMarkup(
        createElement(Sources, {
          q: { ...qualite({}), sources },
          copies,
          maintenant: Date.parse("2027-12-19T16:00:00Z"),
          langue: "fr",
        }),
      );
      expect(plusTard).toContain(ligne("20/11/2026", `copie datée, il y a 394${NBSP}jours`));
    });
  });

  it("a un mot pour chaque code que la collecte peut écrire", () => {
    for (const langue of ["fr", "en"] as const)
      for (const code of CODES) expect(dictionnaire(langue).qualite.echecs.codes[code], code).toBeTruthy();
  });

  for (const langue of ["fr", "en"] as const) {
    it(`${langue} : les sources ont un nom lisible et leur date, jamais le nom d'un fichier ni « relevé manuel »`, () => {
      const html = renderToStaticMarkup(
        createElement(Sources, { q: qualite({}), copies: [], maintenant: Date.parse("2026-12-19T16:00:00Z"), langue }),
      );
      expect(html).not.toMatch(/rir-ripencc|ripe-aut-num|relevé manuel|manual/i);
      expect(html).toContain(
        langue === "fr"
          ? "Adresses attribuées par le RIPE NCC (Europe)"
          : "Addresses allocated by the RIPE NCC (Europe)",
      );
      expect(html).toContain("IPtoASN");
    });
    it(`${langue} : l'en-tête dit le jour de la collecte et celui de sa publication, sans heure`, () => {
      const q = qualite({});
      const html = renderToStaticMarkup(createElement(JoursDeCollecte, { q, langue }));
      expect(html.replaceAll("\u00a0", " ")).toContain(
        langue === "fr"
          ? "La collecte du 11 décembre 2026 a été publiée le même jour. Cela fait trois jours publiés de suite."
          : "The collection of 11 December 2026 was published the same day. That makes three days published in a row.",
      );
      expect(html).not.toMatch(/\d\d:\d\d|UTC/);
    });
  }
});
