// Tests of the open data's page: what it reads of the published state, the files' addresses, and its
// Dataset structured data. A made-up account name and state, no network.
import { describe, expect, it } from "vitest";
import { referenceACiter } from "../pipeline/citer";
import {
  adresseFichierOuvert,
  contenuDe,
  CONTENUS,
  donneesOuvertesDe,
  FICHIERS_OUVERTS,
  formatDuFichier,
  nomDuFichier,
} from "@/lib/donnees/ouvertes";
import { donneesOuvertes as mots } from "@/lib/i18n/fr-donnees";
import type { EtatPublie } from "@/lib/donnees/lecture";
import { jsonLdDataset } from "@/lib/referencement";

const etat = (brut: Record<string, unknown>): EtatPublie => ({
  date: "2026-11-22",
  statut: "preparation",
  jours: 2,
  sommes: {},
  brut,
});

describe("the open data's page", () => {
  it("reads the method's version and the dated sources, and leaves out what is not one", () => {
    const d = donneesOuvertesDe(
      etat({
        versions: { regles: { methode: "0.2.3" } },
        sources: [
          { id: "dila", fiche: 4, etat: "du jour", date: "2026-11-22T00:00:00.000Z" },
          { id: "iptoasn", fiche: 18, etat: "relevé manuel", date: null },
          { id: "<script>", fiche: 1, etat: "du jour", date: "2026-11-22" },
          { id: "ris-ipv4", fiche: "19", etat: "du jour", date: "2026-11-22" },
        ],
      }),
    );
    expect(d).toEqual({
      date: "2026-11-22",
      methode: "0.2.3",
      citer: null,
      sources: [
        { id: "dila", fiche: 4, etat: "du jour", date: "2026-11-22" },
        { id: "iptoasn", fiche: 18, etat: "relevé manuel", date: null },
      ],
    });
    expect(donneesOuvertesDe(etat({ versions: { regles: { methode: "dernière" } } })).methode).toBeNull();
  });

  it("gives the reference to cite only for a published day, word for word the collection's (pipeline/citer.ts)", () => {
    const publie = (brut: Record<string, unknown>): EtatPublie => ({ ...etat(brut), statut: "publie" });
    const reference = referenceACiter("2026-11-22");
    expect(donneesOuvertesDe(publie({ citer: reference })).citer).toBe(reference);
    // A day « en préparation » cites nothing, whatever its file holds; nor does a value of another form.
    expect(donneesOuvertesDe(etat({ citer: reference })).citer).toBeNull();
    expect(donneesOuvertesDe(publie({})).citer).toBeNull();
    expect(donneesOuvertesDe(publie({ citer: `${reference}<script>` })).citer).toBeNull();
    expect(donneesOuvertesDe(publie({ citer: reference.replace("sovermap.com", "exemple.test") })).citer).toBeNull();
  });

  it("links a file of the release only from the project's organization, never a personal account", () => {
    expect(adresseFichierOuvert("SHA256SUMS", "sovermap")).toBe(
      "https://github.com/sovermap/sovermap/releases/download/donnees-courant/SHA256SUMS",
    );
    expect(adresseFichierOuvert("SHA256SUMS", "exemple")).toBeNull();
    expect(adresseFichierOuvert("SHA256SUMS", undefined)).toBeNull();
    expect(adresseFichierOuvert("SHA256SUMS", "ex/../autre")).toBeNull();
  });

  it("names each file by what it holds and by its format", () => {
    expect(formatDuFichier("sovermap-domains.csv")).toBe("CSV");
    expect(formatDuFichier("sovermap-domains.json")).toBe("JSON");
    expect(formatDuFichier("datapackage.json")).toBe("JSON");
    expect(formatDuFichier("SHA256SUMS")).toBe("SHA-256");
    expect(formatDuFichier("donnees-courant.tar.gz")).toBe("TAR.GZ");
    expect(nomDuFichier("sovermap-countries.csv", mots.noms)).toBe(
      "Pays des sièges (CSV). Nombre de domaines par pays du siège retenu",
    );
    expect(nomDuFichier("SHA256SUMS", mots.noms)).toBe(
      "Sommes de contrôle (SHA-256). Pour vérifier chaque fichier CSV ou JSON",
    );
    // Every file is on a line of the page, once, and every line has a file.
    expect(CONTENUS.map((c) => FICHIERS_OUVERTS.filter((f) => contenuDe(f) === c).length)).toEqual([
      2, 2, 2, 2, 1, 1, 1,
    ]);
  });

  it("describes the dataset for the engines, as JSON that no « < » can close", () => {
    const texte = jsonLdDataset("https://sovermap.com", "2026-11-22", [
      { fichier: "sovermap-domains.csv", adresse: "https://github.com/exemple/sovermap/releases/download/x/a.csv" },
      { fichier: "sovermap-domains.json", adresse: "https://github.com/exemple/sovermap/releases/download/x/a.json" },
      { fichier: "SHA256SUMS", adresse: "https://github.com/exemple/sovermap/releases/download/x/SHA256SUMS" },
    ]);
    expect(texte).not.toContain("<");
    const donnees = JSON.parse(texte) as Record<string, unknown>;
    expect(donnees["@type"]).toBe("Dataset");
    expect(donnees["url"]).toBe("https://sovermap.com/donnees");
    expect(String(donnees["description"]).length).toBeGreaterThanOrEqual(50);
    // Its creator, its temporal coverage (the day the files describe), free access, CSV and JSON files only.
    expect(donnees["creator"]).toEqual({ "@type": "Organization", name: "Sovermap", url: "https://sovermap.com/" });
    expect(donnees["temporalCoverage"]).toBe("2026-11-22");
    expect(donnees["isAccessibleForFree"]).toBe(true);
    // Never a `citation`: Google reads it as the related academic articles, not the dataset itself (the reference to
    // cite stays in clear on the data page and on « Citer Sovermap »).
    expect(donnees).not.toHaveProperty("citation");
    expect(donnees["distribution"]).toEqual([
      {
        "@type": "DataDownload",
        encodingFormat: "text/csv",
        contentUrl: "https://github.com/exemple/sovermap/releases/download/x/a.csv",
      },
      {
        "@type": "DataDownload",
        encodingFormat: "application/json",
        contentUrl: "https://github.com/exemple/sovermap/releases/download/x/a.json",
      },
    ]);
  });
});
