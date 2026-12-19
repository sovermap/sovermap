// A source added to the collection's list shows up on the pages that list the day's sources, in both languages, with no
// hand-written line: the list and its count come from the day's state, the names from the two dictionaries.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SourcesDuJour } from "../components/donnees/SourcesDuJour";
import type { DonneesOuvertes } from "../lib/donnees/ouvertes";
import { donneesOuvertes as anglais } from "../lib/i18n/en-donnees";
import { donneesOuvertes as francais } from "../lib/i18n/fr-donnees";
import { SOURCES } from "../pipeline/telechargements";

const decoder = (html: string): string =>
  html
    .split(/<[^>]+>/)
    .join("")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\u00a0/g, " ");

/** The day's state as the pages read it: one dated line for every source of the collection's list, plus the one given. */
const jour = (enPlus: readonly { id: string; fiche: number }[] = []): DonneesOuvertes => ({
  date: "2026-12-19",
  methode: "0.6",
  citer: null,
  sources: [...SOURCES.map(({ id, fiche }) => ({ id, fiche })), ...enPlus].map(({ id, fiche }) => ({
    id,
    fiche,
    etat: "du jour",
    date: "2026-12-19T00:00:00.000Z",
  })),
});

describe("les sources du jour sur les pages Données et Sources", () => {
  for (const [langue, noms] of [
    ["fr", francais.nomsDesSources],
    ["en", anglais.nomsDesSources],
  ] as const) {
    it(`en ${langue} : une ligne par source de la collecte, avec son nom, et le compte suit la liste`, () => {
      const html = renderToStaticMarkup(createElement(SourcesDuJour, { donnees: jour(), langue }));
      const lignes = [...html.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => decoder(m[1] ?? ""));
      expect(lignes).toHaveLength(SOURCES.length);
      for (const { id } of SOURCES) {
        const nom = noms[id as keyof typeof noms];
        expect(
          lignes.some((l) => l.startsWith(decoder(nom))),
          `${langue} : la ligne de ${id}`,
        ).toBe(true);
      }
    });

    it(`en ${langue} : une source nouvelle du jour s'ajoute à la liste sans autre écriture, son identifiant en dernier recours`, () => {
      const html = renderToStaticMarkup(
        createElement(SourcesDuJour, { donnees: jour([{ id: "source-nouvelle-essai", fiche: 999 }]), langue }),
      );
      const lignes = [...html.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => decoder(m[1] ?? ""));
      expect(lignes).toHaveLength(SOURCES.length + 1);
      expect(lignes.at(-1)?.startsWith("source-nouvelle-essai")).toBe(true);
    });
  }
});
