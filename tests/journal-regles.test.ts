// The day when the proofs moved the home page's figure, said by the journal wherever it speaks of that day: its list, the
// day's page and the feed; and by the Quality page, which never leaves it out in silence. Made-up data; the reader of the
// data is replaced; nothing is read from the network.
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PageJour } from "@/components/pages/JourDuJournal";
import { PageJournal } from "@/components/pages/Journal";
import { PageQualite } from "@/components/pages/Qualite";
import { fluxDuJournal } from "@/lib/donnees/flux-journal";
import { rendreServeur, sansAttaches } from "./rendu-serveur";

const { donnees, ILLISIBLE } = vi.hoisted(() => ({
  donnees: { fichiers: new Map<string, unknown>() },
  /** A file of the day that cannot be read now. */
  ILLISIBLE: Symbol("illisible"),
}));

vi.mock("@/lib/donnees/lecture", () => ({
  lecteur: {
    etat: async () => ({
      statut: "ok",
      donnees: {
        date: "2026-12-25",
        statut: "ok",
        jours: 3,
        sommes: Object.fromEntries([...donnees.fichiers.keys()].map((c) => [c, "a".repeat(64)])),
        brut: {},
      },
      date: "2026-12-25",
    }),
    fichier: async (chemin: string) => {
      const valeur = donnees.fichiers.get(chemin);
      if (valeur === ILLISIBLE) return { statut: "indisponible" };
      return valeur === undefined ? { statut: "absent" } : { statut: "ok", donnees: valeur, date: "2026-12-25" };
    },
    fichierAPart: async () => ({ statut: "absent" }),
  },
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("@/components/coque/Coque", async () => {
  const { createElement: element } = await import("react");
  return { Coque: ({ children }: { children?: ReactNode }) => element("div", null, children) };
});

const FR =
  "Ce jour-là, le chiffre de l’accueil est monté de 11,4 % à 15,2 %, surtout parce que 38 sites de plus sont confirmés par deux sources. Aucun de ces sites n’a changé d’exploitant : c’est la preuve qui est nouvelle.";
const EN =
  "That day, the home page’s figure rose from 11.4% to 15.2%, mainly because 38 more sites are confirmed by two sources. None of these sites changed operator: it is the evidence that is new.";

const chiffre = (n: number) => ({
  auMoinsPourcent: n / 10,
  probablePourcent: 3,
  nonDeterminePourcent: 1,
  domaines: 1000,
});
const jour = (date: string, plus: Record<string, unknown> = {}) => ({
  date,
  etatInitial: false,
  reglesChangees: false,
  changements: [],
  ...plus,
});
const changement = {
  domaine: "service.example",
  couche: "adresses",
  avant: "France|non|ovh-sas|",
  apres: "France|non|scaleway|",
};

function publier(changements: unknown[], histoire = true) {
  donnees.fichiers.clear();
  donnees.fichiers.set("journal/2026/12/2026-12-23.json", jour("2026-12-23"));
  donnees.fichiers.set(
    "journal/2026/12/2026-12-24.json",
    jour("2026-12-24", { reglesChangees: true, certainsSeulement: true, changements }),
  );
  donnees.fichiers.set("journal/2026/12/2026-12-25.json", jour("2026-12-25"));
  donnees.fichiers.set("index/exploitants.json", {});
  if (!histoire) return;
  donnees.fichiers.set("agregats/historique.json", {
    jours: [
      { date: "2026-12-23", methode: "0.6", reglesChangees: false, chiffreTitre: chiffre(114) },
      {
        date: "2026-12-24",
        methode: "0.7",
        reglesChangees: true,
        chiffreTitre: chiffre(152),
        parLesPreuves: { gagnes: 39, perdus: 1 },
      },
      { date: "2026-12-25", methode: "0.7", reglesChangees: false, chiffreTitre: chiffre(152) },
    ],
  });
}

const lisse = (html: string) => html.replace(/[\u00A0\u202F]/g, " ");
const searchParams = Promise.resolve({});
const liste = async (langue: "fr" | "en") => lisse(await rendreServeur(await PageJournal({ langue, searchParams })));
const page = async (langue: "fr" | "en", date: string) =>
  lisse(await rendreServeur(await PageJour({ langue, params: Promise.resolve({ date }), searchParams })));
const flux = async (langue: "fr" | "en") => lisse(await (await fluxDuJournal(langue)).text());

const environnement = { ...process.env };
beforeEach(() => {
  process.env["SITE_PUBLIC"] = "open";
  process.env["NEXT_PUBLIC_SITE_URL"] = "https://site.example";
});
afterEach(() => {
  process.env = { ...environnement };
});

describe("the day when the proofs moved the figure", () => {
  it("is listed by the journal with its sentence, even without a certain move, and its page and the feed say it too", async () => {
    publier([]);
    for (const [langue, phrase, base] of [
      ["fr", FR, ""],
      ["en", EN, "/en"],
    ] as const) {
      const html = await liste(langue);
      expect(html).toContain(phrase);
      expect(html).toContain(`${base}/journal/2026-12-24"`);
      expect(html).not.toContain(`${base}/journal/2026-12-23"`);
      expect(await page(langue, "2026-12-24")).toContain(phrase);
      expect(await flux(langue)).toContain(phrase);
      // Said once: the day before and the day after have nothing to say of it.
      expect(await page(langue, "2026-12-25")).not.toContain(phrase);
      expect((await flux(langue)).split(phrase)).toHaveLength(2);
    }
  });

  it("is said beside the certain moves of that day", async () => {
    publier([changement]);
    expect(await liste("fr")).toMatch(new RegExp(`1 changement.*${FR.slice(0, 40)}`));
    const html = await page("fr", "2026-12-24");
    expect(html).toContain("Seuls les changements d’exploitant dont nous sommes sûrs sont montrés.");
    expect(html).toContain(FR);
    expect(html).toContain("service.example");
  });

  it("is said on an ordinary day too: a relay's list read for the first time proves more, without new rules", async () => {
    publier([]);
    donnees.fichiers.set("journal/2026/12/2026-12-24.json", jour("2026-12-24"));
    for (const texte of [await liste("fr"), await page("fr", "2026-12-24"), await flux("fr")])
      expect(texte).toContain(FR);
    expect(await liste("fr")).toContain('/journal/2026-12-24"');
  });

  it("is never left out in silence when the history cannot be read: an error, as for the journal's other files", async () => {
    publier([]);
    donnees.fichiers.set("agregats/historique.json", ILLISIBLE);
    await expect(liste("fr")).rejects.toThrow("données indisponibles");
    await expect(page("fr", "2026-12-24")).rejects.toThrow("données indisponibles");
    expect((await fluxDuJournal("fr")).status).toBe(503);
    const qualite = () => PageQualite({ langue: "fr", searchParams });
    await expect(qualite()).rejects.toThrow("données indisponibles");
    // No history at all, as on the first days: the page shows itself without it.
    donnees.fichiers.delete("agregats/historique.json");
    await expect(qualite()).resolves.toBeDefined();
  });

  it("is told by its own file alone when the history says nothing of it", async () => {
    publier([], false);
    expect(await liste("fr")).not.toContain("chiffre de l’accueil");
    const html = await page("fr", "2026-12-24");
    expect(sansAttaches(html)).toContain("Une liste ou la méthode a changé ce jour-là");
    expect(html).not.toContain("chiffre de l’accueil");
  });
});
