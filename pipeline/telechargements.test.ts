// Tests of the day's downloads: a fake downloader and temporary folders (no network). Hosts under `.example`.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { FOURNISSEURS } from "./plages-fournisseurs";
import { ErreurDefinitive, RefusRobots, type Reponse, type Telechargeur } from "./sources";
import {
  attenteDemandee,
  type OptionsTelechargement,
  releverManuel,
  sirensDuJour,
  type Source,
  SOURCES as SOURCES_DU_JOUR,
  telechargerSources,
} from "./telechargements";
import { COMMUNES_SIREN_MIN, indexCommunes } from "./territoires";

/** The downloads without the waits between tries: the tests of the retries have their own (pipeline/telechargements.test.ts, « tries »). */
const telecharger = (
  t: Telechargeur,
  travail: string,
  veille: string | null,
  quand: Date,
  sources: readonly Source[] = SOURCES_DU_JOUR,
  options: OptionsTelechargement = { attentesMs: [] },
) => telechargerSources(t, travail, veille, quand, sources, options);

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
    const premier = await telecharger(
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
    const second = await telecharger(t, aujourdhui, hier, new Date("2026-11-21T03:17:00Z"), SOURCES);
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
    await telecharger(faux({ "https://a.example/plages": "192.0.2.0/24\n" }), hier, null, new Date(), verifiee);
    const aujourdhui = temporaire();
    const r = await telecharger(
      faux({ "https://a.example/plages": "<html>Erreur</html>" }),
      aujourdhui,
      hier,
      new Date(),
      verifiee,
    );
    expect(r.map((s) => `${s.id} ${s.etat}`)).toEqual(["plages de la veille"]);
    expect(readFileSync(path.join(aujourdhui, "sources", "plages"), "utf8")).toBe("192.0.2.0/24\n");
  });

  it("asks a small file twice at most, with a short time limit: a server that keeps silent does not hold the day", async () => {
    const demandes: [string, number | undefined][] = [];
    const muet = {
      obtenir: (adresse: string, _entetes?: Record<string, string>, delaiMs?: number) => {
        demandes.push([adresse, delaiMs]);
        return Promise.reject(new DOMException("délai", "TimeoutError"));
      },
    } as unknown as Telechargeur;
    const sources: Source[] = [
      { id: "petite", fiche: 1, url: "https://a.example/petite", frequence: "semaine", petite: true },
      { id: "grande", fiche: 1, url: "https://a.example/grande", frequence: "jour" },
    ];
    const pauses: number[] = [];
    const r = await telechargerSources(muet, temporaire(), null, new Date(), sources, {
      pause: (ms) => {
        pauses.push(ms);
        return Promise.resolve();
      },
    });
    expect(r.map((s) => s.etat)).toEqual(["en échec", "en échec"]);
    expect(demandes).toEqual([
      ...Array.from({ length: 2 }, () => ["https://a.example/petite", 45_000]),
      ...Array.from({ length: 3 }, () => ["https://a.example/grande", undefined]),
    ]);
    expect(pauses).toEqual([30_000, 30_000, 120_000]);
  });

  it("says « en échec » when there is no copy at all", async () => {
    const r = await telecharger(faux({}), temporaire(), null, new Date(), SOURCES);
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
    await telecharger(faux(adresses), hier, null, new Date("2026-12-10T03:17:00Z"), sources);
    const t = faux(adresses);
    const sixJours = await telecharger(t, temporaire(), hier, new Date("2026-12-16T03:17:00Z"), sources);
    expect(sixJours.every((s) => s.etat === "de la semaine")).toBe(true);
    expect(t.demandes).toEqual([]);
    const huitJours = await telecharger(t, temporaire(), hier, new Date("2026-12-18T03:17:00Z"), sources);
    expect(huitJours.every((s) => s.etat === "du jour")).toBe(true);
    expect(t.demandes).toEqual(sources.map((s) => s.url));
  });

  it("takes a page of errors, or an empty list, as a failure: the last copy serves, or none", async () => {
    for (const mauvais of [
      "<html>Erreur</html>",
      JSON.stringify({ regions: [] }),
      JSON.stringify({ regions: [{ cidrs: [] }] }),
    ]) {
      const r = await telecharger(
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
    const etats = await telecharger(faux({ [adresse]: reponse }), travail, null, new Date(), source);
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

describe("the tries of a failing source", () => {
  const source: Source[] = [{ id: "rir-essai", fiche: 21, url: "https://a.example/delegations", frequence: "jour" }];
  /** A downloader that gives, in turn, what the script says: a status, an error, or a body. */
  function scenario(etapes: (number | Error | string)[]): Telechargeur & { demandes: number } {
    const f = { demandes: 0 };
    return Object.assign(f, {
      obtenir: async (url: string): Promise<Reponse> => {
        const etape = etapes[Math.min(f.demandes, etapes.length - 1)];
        f.demandes += 1;
        if (etape instanceof Error) throw etape;
        const corps = typeof etape === "string" ? etape : "";
        return {
          url,
          statut: typeof etape === "number" ? etape : 200,
          entetes: new Headers(),
          corps: Buffer.from(corps),
        };
      },
    }) as unknown as Telechargeur & { demandes: number };
  }
  const essai = async (t: Telechargeur, veille: string | null = null) => {
    const pauses: number[] = [];
    const lignes: string[] = [];
    const etats = await telechargerSources(t, temporaire(), veille, new Date(), source, {
      pause: async (ms) => void pauses.push(ms),
      rapport: (l) => lignes.push(l),
    });
    return { etats, pauses, lignes };
  };

  it("asks again after a wait when the server is busy, and keeps what the second try gives", async () => {
    const t = scenario([503, "contenu"]);
    const { etats, pauses, lignes } = await essai(t);
    expect(etats.map((s) => s.etat)).toEqual(["du jour"]);
    expect(t.demandes).toBe(2);
    expect(pauses).toEqual([30_000]);
    expect(lignes).toEqual(["source rir-essai : essai 1, HTTP 503, nouvel essai dans 30 s"]);
  });

  it("tries three times at most, waits 30 s then 2 min, tells each reason, and then says « en échec »", async () => {
    const t = scenario([new Error("fetch failed", { cause: { code: "ECONNRESET" } }), 429, 502]);
    const { etats, pauses, lignes } = await essai(t);
    expect(etats.map((s) => s.etat)).toEqual(["en échec"]);
    expect(t.demandes).toBe(3);
    expect(pauses).toEqual([30_000, 120_000]);
    expect(lignes).toEqual([
      "source rir-essai : essai 1, ECONNRESET, nouvel essai dans 30 s",
      "source rir-essai : essai 2, HTTP 429, nouvel essai dans 120 s",
      "source rir-essai : essai 3, HTTP 502",
    ]);
  });

  it("says a timeout as « délai dépassé », and a cut body is asked again", async () => {
    const delai = Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" });
    const { lignes } = await essai(scenario([delai, ""]));
    expect(lignes[0]).toBe("source rir-essai : essai 1, délai dépassé, nouvel essai dans 30 s");
    expect(lignes[1]).toBe("source rir-essai : essai 2, taille 0, nouvel essai dans 120 s");
  });

  it("never asks again for what will answer the same: a refusal by robots.txt, a client error", async () => {
    for (const refus of [new RefusRobots("a.example/delegations : interdit par robots.txt"), 404, 403]) {
      const t = scenario([refus]);
      const { etats, pauses, lignes } = await essai(t);
      expect(etats.map((s) => s.etat)).toEqual(["en échec"]);
      expect(t.demandes).toBe(1);
      expect(pauses).toEqual([]);
      expect(lignes).toHaveLength(1);
    }
  });

  it("never asks again for a file that does not read, nor for a redirect that cannot end", async () => {
    const mauvaise: Source[] = [
      {
        id: "rir-mauvaise",
        fiche: 21,
        url: "https://a.example/delegations",
        frequence: "jour",
        verifier: () => {
          throw new Error("format inconnu");
        },
      },
    ];
    const t = scenario(["contenu"]);
    const lignes: string[] = [];
    const etats = await telechargerSources(t, temporaire(), null, new Date(), mauvaise, {
      pause: async () => undefined,
      rapport: (l) => lignes.push(l),
    });
    expect(etats.map((s) => s.etat)).toEqual(["en échec"]);
    expect(t.demandes).toBe(1);
    expect(lignes).toEqual(["source rir-mauvaise : essai 1, format inconnu"]);
    const redirection = scenario([new ErreurDefinitive("plus de 5 redirections : https://a.example/delegations")]);
    const { etats: apres } = await essai(redirection);
    expect(apres.map((s) => s.etat)).toEqual(["en échec"]);
    expect(redirection.demandes).toBe(1);
  });

  it("does not ask again before the wait that the server itself asked for, when it is longer than ours", async () => {
    const avec = (retryAfter: string) => {
      const f = { demandes: 0 };
      return Object.assign(f, {
        obtenir: async (url: string): Promise<Reponse> => {
          f.demandes += 1;
          return {
            url,
            statut: f.demandes === 1 ? 503 : 200,
            entetes: new Headers({ "retry-after": retryAfter }),
            corps: Buffer.from("contenu"),
          };
        },
      }) as unknown as Telechargeur & { demandes: number };
    };
    const court = avec("20");
    expect((await essai(court)).etats.map((s) => s.etat)).toEqual(["du jour"]);
    expect(court.demandes).toBe(2);
    const long = avec("3600");
    expect((await essai(long)).etats.map((s) => s.etat)).toEqual(["en échec"]);
    expect(long.demandes).toBe(1);
  });

  it("reads a Retry-After in seconds or as a date, and nothing else", () => {
    const maintenant = Date.parse("2026-12-17T10:00:00Z");
    expect(attenteDemandee("120", maintenant)).toBe(120_000);
    expect(attenteDemandee("Thu, 17 Dec 2026 10:01:00 GMT", maintenant)).toBe(60_000);
    expect(attenteDemandee("Thu, 17 Dec 2026 09:00:00 GMT", maintenant)).toBe(0);
    expect(attenteDemandee("bientôt", maintenant)).toBeNull();
    expect(attenteDemandee(null, maintenant)).toBeNull();
  });

  it("stops asking again when the phase has used its budget of waiting", async () => {
    const t = scenario([503]);
    const etats = await telechargerSources(t, temporaire(), null, new Date(), source, {
      pause: async () => undefined,
      budgetMs: 0,
    });
    expect(etats.map((s) => s.etat)).toEqual(["en échec"]);
    expect(t.demandes).toBe(1);
  });

  it("falls back on yesterday's copy after the last try, as before", async () => {
    const hier = temporaire();
    await telecharger(scenario(["contenu"]), hier, null, new Date("2026-12-16T03:17:00Z"), source);
    const { etats } = await essai(scenario([503]), hier);
    expect(etats.map((s) => s.etat)).toEqual(["de la veille"]);
  });
});
