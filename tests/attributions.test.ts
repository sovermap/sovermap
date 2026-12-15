// Tests of the sources' attributions (F.1): the real dates of the files a made-up state was made from, the period of
// files or readings of several days, and nothing for a source whose date or name the state does not give. No network.
import { describe, expect, it } from "vitest";
import { attributionsDe } from "@/lib/donnees/attributions";
import type { EtatPublie } from "@/lib/donnees/lecture";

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

/** A date, or a period of two. */
const PERIODE = String.raw`du \d{2}/\d{2}/\d{4}(?: au \d{2}/\d{2}/\d{4})?`;

describe("the sources' attributions (F.1)", () => {
  it("dates each source by the file the state was made from, and gives a period for several days", () => {
    const a = attributionsDe(complet);
    const exigees = a.exigees.join("\n");
    expect(exigees).toContain("copie archivée du 11/12/2024");
    expect(exigees).toContain("liste des noms de domaine des organismes publics, version du 19/11/2026");
    expect(exigees).toContain("fichier dila_refOrga_admin_Etat_fr_20261121.json du 21/11/2026");
    expect(exigees).toContain("Sites internet, mise à jour du 01/11/2026");
    expect(exigees).toContain("mis à jour le 21/11/2026");
    expect(exigees).toContain("RIPE Database (RIPE NCC), copie du 20/11/2026");
    // The DILA's local directory: its file, its address and the dates of its state and of the copy read (fiche 50).
    expect(exigees).toContain(
      "fichier all_latest.tar.bz2 (https://lecomarquage.service-public.gouv.fr/donnees_locales_v4/all_latest.tar.bz2) dans son état du 26/11/2026",
    );
    expect(exigees).toContain("local-administrations-directory, copie du 01/12/2026)");
    // BANATIC (lot 17): credited with the date of its file.
    expect(exigees).toContain("BANATIC (base nationale sur l’intercommunalité), fichier du 27/01/2025");
    // INPI (fiche 35): credited with the date of the state read.
    expect(exigees).toContain("du registre national des entreprises), dans son état du 15/12/2026");
    // The Observatoire of the démarches (card 55): only when their page is published, with the edition and its period.
    expect(exigees).not.toContain("Observatoire de la qualité des démarches");
    expect(attributionsDe(complet, { edition: 15, periode: "octobre 2026" }).exigees.join("\n")).toContain(
      "DINUM, Observatoire de la qualité des démarches en ligne, édition 15 (octobre 2026), Licence Ouverte",
    );
    const courtoisie = a.courtoisie.join("\n");
    expect(courtoisie).toContain("(RIPE NCC, ARIN, APNIC, LACNIC, AFRINIC), du 20/11/2026 au 21/11/2026.");
    // IPtoASN is in the public domain: named, never dated (E.3 of chantier 5).
    expect(courtoisie).toContain("IPtoASN (iptoasn.com)");
    expect(courtoisie).not.toContain("relevé du");
    expect(courtoisie).toContain("version du 19/11/2026");
    expect(courtoisie).toContain("Natural Earth (domaine public)");
    // A licence's name and its version are never cut at the end of a line.
    expect(exigees).toContain("Licence Ouverte 2.0.");
    expect(exigees).toContain("(https://creativecommons.org/licenses/by/4.0/)");
    // The territories' sources, with the date of the directory's state (cards 50 and 52).
    expect(exigees).toContain("base de données locales, fichier all_latest.tar.bz2");
    expect(exigees).toContain("Code officiel géographique au 01/01/2026");
    // And the communes' SIREN numbers, as a courtesy (card 51), only on a day that used them.
    expect(courtoisie).toContain("API Découpage administratif (geo.api.gouv.fr), DINUM");
    const sansListe = attributionsDe(
      etat({ ...complet.brut, sources: [{ id: "communes-siren", fiche: 51, etat: "en échec", date: null }] }),
    );
    expect(sansListe.courtoisie.join("\n")).not.toContain("Découpage administratif");
    // The AMF's documents, dated by their files (Licence Ouverte asks the date of the information reused).
    expect(exigees).toMatch(/Autorité des marchés financiers \(AMF\).* documents du \d{2}\/\d{2}\/\d{4}/);
  });

  it("leaves out a source whose date or name the state does not give, never dating it wrong", () => {
    const a = attributionsDe(
      etat({
        versions: { regles: { listes: ["2024-12-11"], perimetre: ["sig:hier:0123"] }, dila: "<script>.json" },
        sources: [{ id: "dila", fiche: 4, etat: "du jour", date: "2026-11-21" }],
      }),
    );
    const tout = [...a.exigees, ...a.courtoisie].join("\n");
    expect(tout).toContain("copie archivée du 11/12/2024");
    expect(tout).not.toContain("version du 11/12/2024");
    expect(tout).not.toMatch(
      /Service-Public\.gouv\.fr \/ DILA|SIG|RIPE Database|IPtoASN|Public Suffix|registres Internet/,
    );
    // The AMF's documents (card 67) come with the companies' table: credited, dated, in both languages.
    expect(a.exigees.join("\n")).toContain("Autorité des marchés financiers (AMF)");
    expect(tout).not.toMatch(/Code officiel géographique|base de données locales|Découpage administratif/);
    expect(attributionsDe(etat({}), null, "en").exigees.join("\n")).toMatch(
      /Autorité des marchés financiers \(AMF\), regulated information .* Licence Ouverte/,
    );
    // The DILA's file, whose name the state does not give, is not credited at all.
    expect(tout).not.toContain("Référentiel de l’organisation administrative de l’État");
    // The countries and the companies come with the site's own referentials: dated where the licence asks (Sirene).
    expect(tout).toMatch(/EU Vocabularies .*\(annexe A6\)\./);
    expect(tout).toMatch(new RegExp(String.raw`base Sirene \(www\.insee\.fr\), données lues ${PERIODE}\.`));
    expect(tout).toMatch(/Données LEI\s: GLEIF\./);
  });
});
