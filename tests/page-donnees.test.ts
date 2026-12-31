// The day's files on the open data's page (components/pages/Donnees.tsx), rendered with a made-up state: a real table of two
// columns, a key for each file at its address in the release, and the file's whole name for who listens to the page.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { PageDonnees } from "@/components/pages/Donnees";
import { adresseFichierOuvert, CONTENUS, FICHIERS_OUVERTS, formatDuFichier } from "@/lib/donnees/ouvertes";
import { donneesOuvertes as en } from "@/lib/i18n/en-donnees";
import { donneesOuvertes as fr } from "@/lib/i18n/fr-donnees";
import { rendreServeur } from "./rendu-serveur";

const jour = vi.hoisted(() => ({ compte: "sovermap" }));

vi.mock("@/lib/site", async (original) => ({ ...(await original<object>()), sitePublic: () => true }));
vi.mock("@/lib/donnees/lecture", () => ({
  compteDonnees: () => jour.compte,
  lecteur: {
    etat: async () => ({
      statut: "ok",
      date: "2026-12-02",
      donnees: {
        date: "2026-12-02",
        statut: "publie",
        jours: 1,
        sommes: {},
        brut: { citer: "Sovermap, état publié du 2026-12-02, https://sovermap.com/donnees, Licence Ouverte 2.0." },
      },
    }),
    fichier: async () => ({ statut: "absent" }),
  },
}));
vi.mock("@/components/coque/Coque", async () => {
  const { createElement } = await import("react");
  return { Coque: ({ children }: { children?: ReactNode }) => createElement("div", null, children) };
});

const page = async (langue: "fr" | "en") =>
  rendreServeur(await PageDonnees({ langue, searchParams: Promise.resolve({}) }));
/** The rows of the table, headings first. */
const rangees = (html: string) => (/<table.*?<\/table>/s.exec(html)?.[0] ?? "").split("<tr").slice(1);
/** What is written between the tags. */
const texte = (html: string) => [...html.matchAll(/(?:^|>)([^<]*)/g)].map((m) => m[1]).join("");

describe.each([
  ["fr", fr],
  ["en", en],
] as const)("the table of the day's files (%s)", (langue, t) => {
  beforeEach(() => {
    jour.compte = "sovermap";
  });

  it("has two headings, then a row for each content: its name, what is in it, a key for each of its files", async () => {
    const [entete = "", ...corps] = rangees(await page(langue));
    expect([...entete.matchAll(/<th role="columnheader" scope="col"[^>]*>([^<]*)</g)].map((m) => m[1])).toEqual([
      t.colonnes.contenu,
      t.colonnes.telecharger,
    ]);
    expect(corps).toHaveLength(CONTENUS.length);
    for (const [i, contenu] of CONTENUS.entries()) {
      expect(corps[i]).toContain(
        `<th role="rowheader" scope="row"><div>${t.noms[contenu].nom}</div><div class="d">${t.noms[contenu].texte}</div></th>`,
      );
    }
    const touches = [...corps.join("").matchAll(/<a class="bouton" href="([^"]+)">(.*?)<\/a>/gs)];
    expect(touches.map((m) => [m[1], texte(m[2] ?? "")])).toEqual(
      FICHIERS_OUVERTS.map((f) => [adresseFichierOuvert(f, "sovermap"), `${formatDuFichier(f)} ${f}`]),
    );
  });

  it("keeps the keys without an address, said unavailable, when the files are not published by the organization", async () => {
    jour.compte = "exemple";
    const html = await page(langue);
    const corps = rangees(html).join("");
    expect(corps).not.toContain("href=");
    expect(corps.split('<a class="bouton" role="link" aria-disabled="true">')).toHaveLength(
      FICHIERS_OUVERTS.length + 1,
    );
    expect(html).toContain(t.sansLiens);
  });

  it("writes the reference to cite apart from the justified text", async () => {
    expect(await page(langue)).toMatch(/<p class="reference">(?:(?!<\/p>)[^])*2026-12-02/);
  });
});
