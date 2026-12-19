// The Quality page says its failures and its point of measure in plain words, never in codes or system names (chantier 6, F.4);
// the codes stay in the published data.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Sources } from "@/components/qualite/Commun";
import { Details } from "@/components/qualite/Details";
import type { Qualite } from "@/lib/donnees/qualite";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import type { Langue } from "@/lib/i18n/langue";

const CODES = ["SERVFAIL", "TIMEOUT", "REFUSED", "ERREUR", "ZONE_MUETTE", "SOUS_ZONE_MUETTE"] as const;

const qualite = (point: string | null, codes: Record<string, number>): Qualite => ({
  date: "2026-12-11",
  jours: 3,
  collecte: {
    debut: "2026-12-11T00:00:00.000Z",
    fin: "2026-12-11T04:40:00.000Z",
    dureeMinutes: 280,
    pointDeMesure: point,
  },
  methode: "0.5",
  couverture: { nomsDeLaListe: 100, nomsMesures: 100, pourcent: 100, domaines: 80, domainesEtat: 50 },
  echecs: { noms: 12, pourcent: 0.1, parCode: codes, pannesConfirmees: 2, pannesPourcent: 0, nonConfirmesPourcent: 0 },
  temoinsConcordants: true,
  regleInterne: null,
  debit: null,
  sources: [],
  repli: null,
  collectes: [],
});
const rendu = (langue: Langue, q: Qualite) => renderToStaticMarkup(createElement(Details, { q, langue }));

describe("the Quality page, in plain words", () => {
  const tous = Object.fromEntries(CODES.map((c, i) => [c, i + 1]));
  for (const langue of ["fr", "en"] as const) {
    it(`${langue} : aucun code d'échec ni nom de système n'est écrit sur la page`, () => {
      const html = rendu(langue, qualite("serveur de GitHub Actions (ubuntu-24.04)", tous));
      expect(html).not.toMatch(/SERVFAIL|TIMEOUT|REFUSED|ERREUR|ZONE_MUETTE|ubuntu|[0-9]{2}\.[0-9]{2}\)/);
      for (const code of CODES) expect(html).toContain(dictionnaire(langue).qualite.echecs.codes[code]);
      expect(html).toContain(dictionnaire(langue).qualite.collecte.pointGithub);
    });
    it(`${langue} : un code inconnu est dit « autre cause », jamais écrit`, () => {
      const html = rendu(langue, qualite(null, { NOUVEAU_CODE: 4 }));
      expect(html).not.toContain("NOUVEAU_CODE");
      expect(html).toContain(dictionnaire(langue).qualite.echecs.autreCode);
    });
  }

  it("un point de mesure qui n'est pas celui de GitHub est montré tel que les données le disent", () => {
    expect(rendu("fr", qualite("un autre serveur", {}))).toContain("un autre serveur");
  });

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
          q: { ...qualite(null, {}), sources },
          copies,
          maintenant: construction,
          langue,
        }),
      );

    const NBSP = "\u00a0";

    it("fr : dit la date et l'âge d'une copie, et laisse une source du jour avec sa seule date", () => {
      const html = sourcesRendues("fr");
      expect(html).toContain(`copie du 20/11/2026, il y a 29${NBSP}jours`);
      expect(html).toContain("copie du 18/12/2026, d’hier");
      expect(html).toContain("copie du 19/12/2026, d’aujourd’hui");
      expect(html).toContain(`copie du 24/11/2026, il y a 25${NBSP}jours`);
      // A source downloaded that day keeps its bare date, and a source without a date an empty cell.
      expect(html).toContain('<td class="valeur">19/12/2026</td>');
      expect(html).toContain('<td class="valeur"></td>');
      expect(html).toContain("copie datée");
    });

    it("en : says the date and the age of a copy in English", () => {
      const html = sourcesRendues("en");
      const { date } = formats("en");
      expect(html).toContain(`copy of ${date("2026-11-20")}, 29${NBSP}days old`);
      expect(html).toContain(`copy of ${date("2026-12-18")}, from yesterday`);
      expect(html).toContain(`copy of ${date("2026-12-19")}, from today`);
      expect(html).toContain("dated copy");
      expect(html).not.toMatch(/il y a|copie/);
    });

    it("ages with the time of the build: the same state, built a year later", () => {
      const plusTard = renderToStaticMarkup(
        createElement(Sources, {
          q: { ...qualite(null, {}), sources },
          copies,
          maintenant: Date.parse("2027-12-19T16:00:00Z"),
          langue: "fr",
        }),
      );
      expect(plusTard).toContain(`copie du 20/11/2026, il y a 394${NBSP}jours`);
    });
  });

  it("a un mot pour chaque code que la collecte peut écrire", () => {
    for (const langue of ["fr", "en"] as const)
      for (const code of CODES) expect(dictionnaire(langue).qualite.echecs.codes[code], code).toBeTruthy();
  });
});
