// Tests of the sources' attributions: the real dates of the files a made-up state was made from, the period of
// files or readings of several days, and nothing for a source whose date or name the state does not give. No network.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { attributionsDe } from "@/lib/donnees/attributions";
import type { EtatPublie } from "@/lib/donnees/lecture";
import { fr } from "@/lib/i18n/fr";
import { CARTE_CADRE } from "@/lib/i18n/navigateur-territoires";

const etat = (brut: Record<string, unknown>): EtatPublie => ({
  date: "2026-11-22",
  statut: "preparation",
  jours: 2,
  sommes: {},
  brut,
});

const complet = etat({
  versions: {
    regles: {
      listes: ["2026-11-19", "2024-12-11"],
      perimetre: ["sig:2026-11-01:0123456789ab", "mesr:2026-11-21:ba9876543210"],
      psl: "2026-11-19_08-30-20_UTC",
      iptoasn: "2026-11-20T00:00:00.000Z",
    },
    dila: "dila_refOrga_admin_Etat_fr_20261121.json",
  },
  territoires: { annuaire: "2026-11-26", annuaireCopie: "2026-12-01" },
  sources: [
    { id: "dila", fiche: 4, etat: "du jour", date: "2026-11-21T03:32:02.000Z" },
    { id: "ripe-organisation", fiche: 22, etat: "du jour", date: "2026-11-20T23:22:51.000Z" },
    { id: "rir-arin", fiche: 21, etat: "du jour", date: "2026-11-21T14:00:27.000Z" },
    { id: "rir-ripencc", fiche: 21, etat: "du jour", date: "2026-11-20T23:13:04.000Z" },
    { id: "communes-siren", fiche: 51, etat: "de la semaine", date: "2026-11-18T03:20:00.000Z" },
  ],
});

/** A date in full words, never cut at the end of a line; or a period of two. */
const JOUR = String.raw`\d{1,2}(?:er)?\u00a0\p{L}+\u00a0\d{4}`;
const PERIODE = `du ${JOUR}(?: au ${JOUR})?`;
/** « 11 décembre 2024 », with the spaces that hold it on one line. */
const le = (date: string) => date.replaceAll(" ", "\u00a0");

describe("the sources' attributions", () => {
  it("dates each source by the file the state was made from, and gives a period for several days", () => {
    const a = attributionsDe(complet);
    const exigees = a.exigees.join("\n");
    expect(exigees).toContain(`copie archivée du ${le("11 décembre 2024")}`);
    expect(exigees).toContain(`liste des noms de domaine des organismes publics, version du ${le("19 novembre 2026")}`);
    expect(exigees).toContain(`fichier dila_refOrga_admin_Etat_fr_20261121.json du ${le("21 novembre 2026")}`);
    expect(exigees).toContain(`Sites internet, mise à jour du ${le("1er novembre 2026")}`);
    expect(exigees).toContain(`mis à jour le ${le("21 novembre 2026")}`);
    expect(exigees).toContain(`RIPE Database (RIPE NCC), copie du ${le("20 novembre 2026")}`);
    // The DILA's local directory: its file, its address and the dates of its state and of the copy read (fiche 50).
    expect(exigees).toContain(
      `fichier all_latest.tar.bz2 (https://lecomarquage.service-public.gouv.fr/donnees_locales_v4/all_latest.tar.bz2) dans son état du ${le("26 novembre 2026")}`,
    );
    expect(exigees).toContain(`local-administrations-directory, copie du ${le("1er décembre 2026")})`);
    // BANATIC: credited with the date of its file.
    expect(exigees).toContain(`BANATIC (base nationale sur l’intercommunalité), fichier du ${le("27 janvier 2025")}`);
    // INPI (fiche 35): credited with the date of the state read.
    expect(exigees).toContain(`du registre national des entreprises), dans son état du ${le("15 décembre 2026")}`);
    // The Observatoire of the démarches: only when their page is published, with the edition and its period.
    expect(exigees).not.toContain("Observatoire de la qualité des démarches");
    expect(attributionsDe(complet, { edition: 15, periode: "octobre 2026" }).exigees.join("\n")).toContain(
      "DINUM, Observatoire de la qualité des démarches en ligne, édition 15 (octobre 2026), Licence Ouverte",
    );
    const courtoisie = a.courtoisie.join("\n");
    expect(courtoisie).toContain(
      `(RIPE NCC, ARIN, APNIC, LACNIC, AFRINIC), du ${le("20 novembre 2026")} au ${le("21 novembre 2026")}.`,
    );
    // IPtoASN is in the public domain: named, never dated.
    expect(courtoisie).toContain("IPtoASN (iptoasn.com)");
    expect(courtoisie).not.toContain("relevé du");
    expect(courtoisie).toContain(`version du ${le("19 novembre 2026")}`);
    expect(courtoisie).toContain("Natural Earth (domaine public)");
    // A licence's name and its version are never cut at the end of a line.
    expect(exigees).toContain("Licence Ouverte 2.0.");
    expect(exigees).toContain("(https://creativecommons.org/licenses/by/4.0/)");
    // The territories' sources, with the date of the directory's state (cards 50 and 52).
    expect(exigees).toContain("base de données locales, fichier all_latest.tar.bz2");
    expect(exigees).toMatch(/Code officiel géographique au 1er\sjanvier\s2026/);
    // And the communes' SIREN numbers, as a courtesy, only on a day that used them.
    expect(courtoisie).toContain("API Découpage administratif (geo.api.gouv.fr), DINUM");
    const sansListe = attributionsDe(
      etat({ ...complet.brut, sources: [{ id: "communes-siren", fiche: 51, etat: "en échec", date: null }] }),
    );
    expect(sansListe.courtoisie.join("\n")).not.toContain("Découpage administratif");
    // The AMF's documents, dated by their files (Licence Ouverte asks the date of the information reused).
    expect(exigees).toMatch(
      new RegExp(String.raw`Autorité des marchés financiers \(AMF\).* documents ${PERIODE}`, "u"),
    );
  });

  it("leaves out a source whose date or name the state does not give, never dating it wrong", () => {
    const a = attributionsDe(
      etat({
        versions: { regles: { listes: ["2024-12-11"], perimetre: ["sig:hier:0123"] }, dila: "<script>.json" },
        sources: [{ id: "dila", fiche: 4, etat: "du jour", date: "2026-11-21" }],
      }),
    );
    const tout = [...a.exigees, ...a.courtoisie].join("\n");
    expect(tout).toContain(`copie archivée du ${le("11 décembre 2024")}`);
    expect(tout).not.toContain(`version du ${le("11 décembre 2024")}`);
    expect(tout).not.toMatch(
      /Service-Public\.gouv\.fr \/ DILA|SIG|RIPE Database|IPtoASN|Public Suffix|registres Internet/,
    );
    // The AMF's documents come with the companies' table: credited, dated, in both languages.
    expect(a.exigees.join("\n")).toContain("Autorité des marchés financiers (AMF)");
    expect(tout).not.toMatch(/Code officiel géographique|base de données locales|Découpage administratif/);
    expect(attributionsDe(etat({}), null, "en").exigees.join("\n")).toMatch(
      /Autorité des marchés financiers \(AMF\), regulated information .* Licence Ouverte/,
    );
    // The DILA's file, whose name the state does not give, is not credited at all.
    expect(tout).not.toContain("Référentiel de l’organisation administrative de l’État");
    // The countries and the companies come with the site's own referentials: dated where the licence asks (Sirene).
    expect(tout).toMatch(/EU Vocabularies .*\(annexe A6\)\./);
    expect(tout).toMatch(new RegExp(String.raw`base Sirene \(www\.insee\.fr\), données lues ${PERIODE}\.`, "u"));
    expect(tout).toMatch(/Données LEI\s: GLEIF\./);
  });

  it("credits the registers of companies outside Europe as their terms ask, in both languages (fiches 96 to 98)", () => {
    const fr = attributionsDe(etat({}));
    const en = attributionsDe(etat({}), null, "en");
    // Australia: CC BY 3.0, the licence named with its address; Japan: the source, its address, and the reworking said.
    expect(fr.exigees.join("\n")).toMatch(
      new RegExp(
        String.raw`Investments Commission \(ASIC\), .*data\.gov\.au, lecture ${PERIODE}, CC\sBY\s3\.0\sAustralie`,
        "u",
      ),
    );
    expect(fr.exigees.join("\n")).toMatch(
      new RegExp(
        String.raw`Japon\s: .*houjin-bangou\.nta\.go\.jp/\), lecture ${PERIODE}\s; mis en forme par Sovermap`,
        "u",
      ),
    );
    expect(en.exigees.join("\n")).toMatch(/licenses\/by\/3\.0\/au\/\); formatted by Sovermap\./);
    expect(en.exigees.join("\n")).toMatch(/National Tax Agency .*; formatted by Sovermap\./);
    // The American States' files are in the public domain: named by courtesy, never among the required ones.
    expect(fr.courtoisie.join("\n")).toMatch(/États-Unis \(domaine public\)\s: .*Colorado, .*Texas\./);
    expect(fr.exigees.join("\n")).not.toContain("Texas");
  });
});

/** The licences and conditions that ask for a credit, as the registry's summary table words them. */
const CREDIT_EXIGE =
  /Licence Ouverte|etalab-2\.0|CC BY|attribution|paternité|à citer|à mentionner|source mentionnée|source citée|source, date/i;

/** Where the site credits each retained source whose licence asks for it: the sources' attributions, unless said otherwise. */
const CREDITS: Readonly<Record<number, RegExp>> = {
  1: /DINUM, liste des noms de domaine des organismes publics, version du/,
  2: /DINUM \/ Etalab, liste des noms de domaine des organismes publics, copie archivée/,
  4: /Référentiel de l’organisation administrative de l’État/,
  5: /Sites internet, mise à jour du/,
  8: /Principaux établissements d’enseignement supérieur/,
  32: /base Sirene/,
  44: /Code de rédaction interinstitutionnel/,
  46: /décisions d’adéquation de la Commission/,
  50: /Annuaire de l’administration, base de données locales/,
  52: /Code officiel géographique/,
  55: /Observatoire de la qualité des démarches en ligne/,
  67: /Autorité des marchés financiers \(AMF\)/,
  71: /Autorité de la concurrence, de l’Arcep et de la CNIL/,
  72: /de l’Arcep/,
  73: /de la CNIL/,
  97: /Australian Securities and Investments Commission/,
  98: /Agence nationale des impôts/,
  99: /comptes publiés au Journal officiel par la DILA/,
};
/** Credited where they are shown: the Radiographie (40), the map of the territories and the licences (53). */
const AILLEURS: Readonly<Record<number, string>> = { 40: fr.radiographie.secnumcloud.source, 53: CARTE_CADRE.fr.fond };

describe("a source of the registry whose licence asks for a credit", () => {
  it("has its credit on the site, or its reason not to, as soon as it is retained", () => {
    const lignes = readFileSync("docs/sources.md", "utf8").split("\n");
    const debut = lignes.findIndex((l) => l.startsWith("| # | Source |"));
    const fin = lignes.findIndex((l, i) => i > debut && !l.startsWith("|"));
    const exigees = lignes.slice(debut + 2, fin).flatMap((l) => {
      const c = l.split("|").map((x) => x.trim());
      return /^\*{0,2}Retenue/.test(c.at(-2) ?? "") && CREDIT_EXIGE.test(c[4] ?? "") ? [Number(c[1])] : [];
    });
    const texte = attributionsDe(complet, { edition: 15, periode: "octobre 2026" }).exigees.join("\n");
    expect(exigees.filter((n) => !(CREDITS[n]?.test(texte) || n in AILLEURS))).toEqual([]);
    expect(exigees.length).toBeGreaterThan(15);
    expect(AILLEURS[40]).toContain("ANSSI");
    expect(AILLEURS[53]).toContain("IGN, ADMIN EXPRESS");
  });
});
