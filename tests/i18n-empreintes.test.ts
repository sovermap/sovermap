// A French text that changed since its translation was read makes this test fail. The fingerprints of the
// French texts (lib/i18n/empreintes-fr.json) are those of the last time the English was read against the French. To
// make the test pass again: read the English of every text it names, change it if the French changed in its meaning,
// then run `npm run i18n:empreintes` and keep the new file with the change.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { empreintesFrancaises, feuilles } from "@/lib/i18n/empreintes";
import * as enDonnees from "@/lib/i18n/en-donnees";
import { erreur as enErreur } from "@/lib/i18n/en-erreur";
import * as enTextes from "@/lib/i18n/en-textes";
import { en } from "@/lib/i18n/en";
import { GLOSSAIRE, MOTS_REFUSES_EN } from "@/lib/i18n/glossaire";
import * as frDonnees from "@/lib/i18n/fr-donnees";
import { erreur as frErreur } from "@/lib/i18n/fr-erreur";
import * as frTextes from "@/lib/i18n/fr-textes";
import { fr } from "@/lib/i18n/fr";

const FICHIER = path.join(process.cwd(), "lib", "i18n", "empreintes-fr.json");

// The texts of the pages are objects; the helpers that build them are not texts.
const pages = Object.fromEntries(Object.entries(frTextes).filter(([, v]) => typeof v === "object" && v !== null));
const actuelles = empreintesFrancaises({ fr, donnees: frDonnees, erreur: frErreur, textes: pages });

if (process.env["I18N_ECRIRE"] === "1") writeFileSync(FICHIER, `${JSON.stringify(actuelles, null, 1)}\n`);

describe("the French texts and their translations", () => {
  it("every French text is unchanged since the English was read against it", () => {
    const gardees = JSON.parse(readFileSync(FICHIER, "utf8")) as Record<string, string>;
    const cles = new Set([...Object.keys(gardees), ...Object.keys(actuelles)]);
    const changes: string[] = [];
    const nouvelles: string[] = [];
    const retirees: string[] = [];
    for (const cle of cles) {
      const avant = gardees[cle];
      const apres = actuelles[cle];
      if (avant === undefined) nouvelles.push(cle);
      else if (apres === undefined) retirees.push(cle);
      else if (avant !== apres) changes.push(cle);
    }
    const dire = (titre: string, liste: string[]) =>
      liste.length === 0
        ? ""
        : `\n${titre} (${liste.length}) :\n  ${liste.slice(0, 12).join("\n  ")}${liste.length > 12 ? "\n  …" : ""}`;
    const message =
      `${dire("Textes français changés depuis leur traduction : relire l'anglais", changes)}` +
      `${dire("Textes français nouveaux : traduire", nouvelles)}` +
      `${dire("Textes français retirés", retirees)}` +
      "\nPuis : npm run i18n:empreintes";
    expect(changes.length + nouvelles.length + retirees.length, message).toBe(0);
  });

  it("has a fingerprint for every text: the file is not empty or truncated", () => {
    // The shape itself is tests/i18n-parite.test.ts's.
    expect(Object.keys(actuelles).length).toBeGreaterThan(500);
  });
});

describe("the words of the glossary", () => {
  const pagesEn = Object.fromEntries(Object.entries(enTextes).filter(([, v]) => typeof v === "object" && v !== null));
  // The same names for both languages, so that a French text and its translation have the same path.
  const textesFr = feuilles({ fr, donnees: frDonnees, erreur: frErreur, textes: pages }, "");
  const textesEn = feuilles({ fr: en, donnees: enDonnees, erreur: enErreur, textes: pagesEn }, "");

  const contient = (texte: string, mot: string) => texte.toLowerCase().includes(mot.toLowerCase());
  /** The French word as a whole word (« exploitante » is not « exploitant »). */
  const contientMot = (texte: string, mot: string) => new RegExp(`(?<![\\p{L}])${mot}(?![\\p{L}])`, "iu").test(texte);
  /** A data's name, a link's address or a value is never translated (tests/i18n-parite.test.ts). */
  const estUneValeur = (chemin: string) => /\.(donnee|valeur|vers|langue|chemin)$/.test(chemin);

  it("has its French words written in the English text of the same place", () => {
    const manques: string[] = [];
    for (const [chemin, francais] of textesFr) {
      const anglais = textesEn.get(chemin);
      if (anglais === undefined || estUneValeur(chemin)) continue;
      for (const mot of GLOSSAIRE)
        if (contientMot(francais, mot.fr) && ![mot.en].flat().some((en) => contient(anglais, en)))
          manques.push(`${chemin} : « ${mot.fr} » sans « ${[mot.en].flat().join(" » ni « ")} »`);
    }
    expect(manques.slice(0, 20), `${manques.length} textes à reprendre`).toEqual([]);
  });

  it("never writes a refused English word", () => {
    const trouves: string[] = [];
    for (const [chemin, anglais] of textesEn)
      for (const mot of MOTS_REFUSES_EN) if (contient(anglais, mot)) trouves.push(`${chemin} : « ${mot} »`);
    expect(trouves).toEqual([]);
  });
});
