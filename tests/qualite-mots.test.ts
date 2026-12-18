// The Quality page says its failures in plain words, never in codes, and shows nothing of how the collection is run
// (no point of measure, no start or end time, no duration); the codes stay in the published data.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EnTete, Sources } from "@/components/qualite/Commun";
import { Details } from "@/components/qualite/Details";
import { fraicheurDe } from "@/lib/donnees/fraicheur";
import type { Qualite } from "@/lib/donnees/qualite";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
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
  debit: null,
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

  it("a un mot pour chaque code que la collecte peut écrire", () => {
    for (const langue of ["fr", "en"] as const)
      for (const code of CODES) expect(dictionnaire(langue).qualite.echecs.codes[code], code).toBeTruthy();
  });

  for (const langue of ["fr", "en"] as const) {
    it(`${langue} : les sources ont un nom lisible et leur date, jamais le nom d'un fichier ni « relevé manuel »`, () => {
      const html = renderToStaticMarkup(createElement(Sources, { q: qualite({}), langue }));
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
      const html = renderToStaticMarkup(
        createElement(EnTete, { q, f: fraicheurDe(q, Date.parse("2026-12-11T10:00:00Z")), langue }),
      );
      expect(html).toContain(langue === "fr" ? "Collecte du 11/12/2026, publiée le 11/12/2026" : "Collection of");
      expect(html).not.toMatch(/\d\d:\d\d|UTC/);
    });
  }
});
