// Tests of the day's downloads: a fake downloader and temporary folders (no network). Hosts under `.example`.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { FOURNISSEURS } from "./plages-fournisseurs";
import type { Reponse, Telechargeur } from "./sources";
import {
  releverManuel,
  sirensDuJour,
  type Source,
  SOURCES as SOURCES_DU_JOUR,
  telechargerSources,
} from "./telechargements";
import { COMMUNES_SIREN_MIN, indexCommunes } from "./territoires";

const dossiers: string[] = [];
const temporaire = () => {
  const d = mkdtempSync(path.join(tmpdir(), "sovermap-essai-"));
  dossiers.push(d);
  return d;
};
afterEach(() => {
  for (const d of dossiers.splice(0)) rmSync(d, { recursive: true, force: true });
});

const SOURCES: Source[] = [
  { id: "quotidien", fiche: 1, url: "https://a.example/q", frequence: "jour" },
  { id: "hebdo", fiche: 2, url: "https://a.example/h", frequence: "semaine" },
];

function faux(reponses: Record<string, string | null>): Telechargeur & { demandes: string[] } {
  const demandes: string[] = [];
  return {
    demandes,
    obtenir: async (url: string): Promise<Reponse> => {
      demandes.push(url);
      const corps = reponses[url];
      if (corps === null || corps === undefined) throw new Error("réseau");
      return {
        url,
        statut: 200,
        entetes: new Headers({ "last-modified": "Thu, 19 Nov 2026 08:30:26 GMT" }),
        corps: Buffer.from(corps),
      };
    },
  } as unknown as Telechargeur & { demandes: string[] };
}

describe("the day's downloads", () => {
  it("keeps the file and its date, then falls back on the last copy when a source fails", async () => {
    const hier = temporaire();
    const premier = await telechargerSources(
      faux({ "https://a.example/q": "q1", "https://a.example/h": "h1" }),
      hier,
      null,
      new Date("2026-11-20T03:17:00Z"),
      SOURCES,
    );
    expect(premier.map((s) => `${s.id} ${s.etat} ${s.date}`)).toEqual([
      "quotidien du jour 2026-11-19T08:30:26.000Z",
      "hebdo du jour 2026-11-19T08:30:26.000Z",
    ]);
    const aujourdhui = temporaire();
    const t = faux({ "https://a.example/q": null, "https://a.example/h": "h2" });
    const second = await telechargerSources(t, aujourdhui, hier, new Date("2026-11-21T03:17:00Z"), SOURCES);
    expect(second.map((s) => `${s.id} ${s.etat}`)).toEqual(["quotidien de la veille", "hebdo de la semaine"]);
    expect(t.demandes).toEqual(["https://a.example/q"]);
    expect(readFileSync(path.join(aujourdhui, "sources", "quotidien"), "utf8")).toBe("q1");
  });

  it("takes a copy surveyed by hand, dated by its name, never downloaded", () => {
    const depot = temporaire();
    const fichier = path.join(depot, "ip2asn-combined-2026-11-20.tsv.gz");
    writeFileSync(fichier, "copie");
    const travail = temporaire();
    const s = releverManuel(travail, "iptoasn", 18, fichier, new Date("2026-11-21T03:17:00Z"));
    expect(s).toMatchObject({ id: "iptoasn", etat: "relevé manuel", date: "2026-11-20T00:00:00.000Z", octets: 5 });
    expect(readFileSync(path.join(travail, "sources", "iptoasn"), "utf8")).toBe("copie");
    expect(() => releverManuel(travail, "iptoasn", 18, path.join(depot, "sans-date.tsv.gz"), new Date())).toThrow(
      /date/,
    );
  });

  it("takes a body its source does not give (an error page with status 200) as a failure: yesterday's copy serves", async () => {
    const verifiee: Source[] = [
      {
        id: "plages",
        fiche: 1,
        url: "https://a.example/plages",
        frequence: "jour",
        verifier: (c) => {
          if (!/^[0-9.]+\/\d+$/m.test(c.toString("utf8"))) throw new Error("aucune plage");
        },
      },
    ];
    const hier = temporaire();
    await telechargerSources(faux({ "https://a.example/plages": "192.0.2.0/24\n" }), hier, null, new Date(), verifiee);
    const aujourdhui = temporaire();
    const r = await telechargerSources(
      faux({ "https://a.example/plages": "<html>Erreur</html>" }),
      aujourdhui,
      hier,
      new Date(),
      verifiee,
    );
    expect(r.map((s) => `${s.id} ${s.etat}`)).toEqual(["plages de la veille"]);
    expect(readFileSync(path.join(aujourdhui, "sources", "plages"), "utf8")).toBe("192.0.2.0/24\n");
  });

  it("says « en échec » when there is no copy at all", async () => {
    const r = await telechargerSources(faux({}), temporaire(), null, new Date(), SOURCES);
    expect(r.map((s) => s.etat)).toEqual(["en échec", "en échec"]);
  });
});

describe("the providers' own ranges among the day's sources (card 80 and following)", () => {
  const sources = SOURCES_DU_JOUR.filter((s) => FOURNISSEURS.some((f) => f.source === s.id));
  const fichier = JSON.stringify({ regions: [{ region: "r", cidrs: [{ cidr: "192.0.2.0/24", tags: ["OCI"] }] }] });

  it("downloads each provider's file once a week, at the address the link cites", () => {
    expect(sources.map((s) => s.id)).toEqual(FOURNISSEURS.map((f) => f.source));
    for (const s of sources) {
      const f = FOURNISSEURS.find((x) => x.source === s.id);
      expect(s.frequence).toBe("semaine");
      expect(s.url).toBe(f?.url);
      expect(s.fiche).toBe(f?.fiche);
    }
  });

  it("keeps the file for six days and a half, then reads it again", async () => {
    const hier = temporaire();
    const adresses = Object.fromEntries(sources.map((s) => [s.url, fichier]));
    await telechargerSources(faux(adresses), hier, null, new Date("2026-12-10T03:17:00Z"), sources);
    const t = faux(adresses);
    const sixJours = await telechargerSources(t, temporaire(), hier, new Date("2026-12-16T03:17:00Z"), sources);
    expect(sixJours.every((s) => s.etat === "de la semaine")).toBe(true);
    expect(t.demandes).toEqual([]);
    const huitJours = await telechargerSources(t, temporaire(), hier, new Date("2026-12-18T03:17:00Z"), sources);
    expect(huitJours.every((s) => s.etat === "du jour")).toBe(true);
    expect(t.demandes).toEqual(sources.map((s) => s.url));
  });

  it("takes a page of errors, or an empty list, as a failure: the last copy serves, or none", async () => {
    for (const mauvais of [
      "<html>Erreur</html>",
      JSON.stringify({ regions: [] }),
      JSON.stringify({ regions: [{ cidrs: [] }] }),
    ]) {
      const r = await telechargerSources(
        faux(Object.fromEntries(sources.map((s) => [s.url, mauvais]))),
        temporaire(),
        null,
        new Date(),
        sources,
      );
      expect(
        r.every((s) => s.etat === "en échec"),
        mauvais,
      ).toBe(true);
    }
  });
});

describe("the communes' SIREN among the day's sources (card 51)", () => {
  const source = SOURCES_DU_JOUR.filter((x) => x.id === "communes-siren");
  const adresse = source[0]?.url ?? "";
  const index = indexCommunes("typecom,com,dep,reg,ctcd,libelle,comparent\nCOM,10000,10,44,10D,Exemple-Ville,");
  const liste = (nombre: number) =>
    JSON.stringify(
      Array.from({ length: nombre }, (_, i) => ({
        code: String(10_000 + i),
        siren: String(210_000_000 + i),
        codeEpci: "200000000",
      })),
    );
  const lire = async (reponse: string | null) => {
    const travail = temporaire();
    const etats = await telechargerSources(faux({ [adresse]: reponse }), travail, null, new Date(), source);
    return { travail, etats, sirens: sirensDuJour(travail, etats, index) };
  };

  it("is read once a week, and serves the day's join", async () => {
    expect(source.map((s) => `${s.fiche} ${s.frequence}`)).toEqual(["51 semaine"]);
    const { etats, sirens } = await lire(liste(COMMUNES_SIREN_MIN));
    expect(etats.map((s) => s.etat)).toEqual(["du jour"]);
    expect(sirens.communes.get("210000000")?.code).toBe("10000");
  });

  it("gives no SIREN, and says the source failed, when the download fails or is too short, with no last copy", async () => {
    for (const reponse of [null, liste(COMMUNES_SIREN_MIN - 1), "<html>Erreur</html>"]) {
      const { etats, sirens } = await lire(reponse);
      expect(etats.map((s) => s.etat)).toEqual(["en échec"]);
      expect(sirens.communes.size).toBe(0);
    }
  });

  it("gives none either, and says so, when the copy among the sources does not read", async () => {
    const { travail, etats } = await lire(liste(COMMUNES_SIREN_MIN));
    writeFileSync(path.join(travail, "sources", "communes-siren"), "[");
    expect(sirensDuJour(travail, etats, index).communes.size).toBe(0);
    expect(etats).toMatchObject([{ etat: "en échec", date: null, sha256: null }]);
    // A day whose first half did not read the list has no such source at all.
    expect(sirensDuJour(travail, [], index).communes.size).toBe(0);
  });
});
