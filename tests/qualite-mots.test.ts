// The Quality page says its failures and its point of measure in plain words, never in codes or system names (chantier 6, F.4);
// the codes stay in the published data.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Details } from "@/components/qualite/Details";
import type { Qualite } from "@/lib/donnees/qualite";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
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

  it("a un mot pour chaque code que la collecte peut écrire", () => {
    for (const langue of ["fr", "en"] as const)
      for (const code of CODES) expect(dictionnaire(langue).qualite.echecs.codes[code], code).toBeTruthy();
  });
});
