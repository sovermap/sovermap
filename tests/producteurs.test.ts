// Who says what a source says (docs/methode.md § 5). Two independent producers make a level « confirmé », and the
// pipeline only counts the producers written beside the sources: a wrong producer is a wrong level, published. It is
// written by hand, by where the words come from and by what they are cited for; this file holds both rules.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { ReferentielCdn } from "@/pipeline/cdn";
import { ELLE_MEME, MERE_INCONNUE, niveauSources } from "@/pipeline/societes";
import type { ReferentielAs, ReferentielSocietes, Source } from "@/pipeline/societes";

const { societes, producteurs } = JSON.parse(readFileSync("referentiels/societes.json", "utf8")) as ReferentielSocietes;
const reseaux = (JSON.parse(readFileSync("referentiels/as-societes.json", "utf8")) as ReferentielAs).as;
const relais = (JSON.parse(readFileSync("referentiels/cdn.json", "utf8")) as ReferentielCdn).fournisseurs;

/** What a source is cited for: who a company is, who holds it, who runs a network, who runs a relay. */
type Role = "identité" | "lien" | "réseau" | "relais";
type Citation = { ou: string; role: Role; source: Source };

const citations: readonly Citation[] = [
  ...Object.entries(societes).flatMap(([cle, s]) => [
    ...s.sources.map((source): Citation => ({ ou: cle, role: "identité", source })),
    ...s.sources_mere.map((source): Citation => ({ ou: cle, role: "lien", source })),
  ]),
  ...Object.entries(reseaux).flatMap(([asn, r]) =>
    r.sources.map((source): Citation => ({ ou: `AS${asn}`, role: "réseau", source })),
  ),
  ...relais.flatMap((f) =>
    (f.sources_societe ?? []).map((source): Citation => ({ ou: `relais ${f.id}`, role: "relais", source })),
  ),
];
const dire = ({ ou, role, source }: Citation): string => `${ou} (${role}) : ${source.producteur} <${source.url}>`;

/** The addresses that belong to one producer, whatever it is cited for. Every other address is the company's own. */
const HOTES: Readonly<Record<string, string>> = {
  "recherche-entreprises.api.gouv.fr": "insee",
  "annuaire-entreprises.data.gouv.fr": "insee",
  "ftp.ripe.net": "ripe",
  "rdap.db.ripe.net": "ripe",
  "iptoasn.com": "iptoasn",
  "www.data.gouv.fr": "dila",
  "tabular-api.data.gouv.fr": "dgcl",
  "www.arcep.fr": "arcep",
  "www.cnil.fr": "cnil",
  "www.autoritedelaconcurrence.fr": "autorite-de-la-concurrence",
  "ec.europa.eu": "commission-europeenne",
  "ares.gov.cz": "ares",
  "www.evi.gv.at": "evi",
  "www.wko.at": "wko",
  "www.boe.es": "boe",
  "portal.registryagency.bg": "registre-bulgare",
  "www.bix.hu": "bix",
  "www.namex.it": "namex",
  "www.torix.ca": "torix",
  "data.colorado.gov": "colorado",
  "data.gov.au": "asic",
  "www.houjin-bangou.nta.go.jp": "impots-japon",
};
const GLEIF = new Set(["api.gleif.org", "search.gleif.org"]);
const COMPANIES_HOUSE = "find-and-update.company-information.service.gov.uk";

/**
 * The LEI records whose producer their number does not tell. An LEI issued by Insee starts with 9695, and Insee checks
 * it in its own register: one hand with Sirene. A record keeps its number when another issuer takes it over, and
 * another issuer may check a French company in Sirene (validation authority RA000189): read in GLEIF, one by one.
 */
const LEI_REPRIS_A_L_INSEE = new Set(["969500C1KK5OLNWK1S69"]);
const LEI_CONTROLES_DANS_SIRENE = new Set([
  "894500RUTNNGR1OW3C49",
  "8945003DBP5R6EXQIY81",
  "894500GDVG9YKFMG7H72",
  "6488OD9K7260RS0NU826",
]);

/** The LEI records that the Czech register of companies checked (RA000163): one hand with ARES, which shows it. */
const LEI_CONTROLES_EN_TCHEQUIE = new Set(["315700IN8PD2O9WEAD25", "31570010000000045200"]);

/** The producer that an address and a role ask for. */
function producteurAttendu({ role, source }: Citation): string {
  const { host, pathname } = new URL(source.url);
  if (GLEIF.has(host)) {
    // What a company declares to GLEIF about its parents is its own word, whoever issued the record.
    if (role === "lien") return ELLE_MEME;
    const lei = /[0-9A-Z]{18}[0-9]{2}/.exec(source.url)?.[0] ?? "";
    const insee = (lei.startsWith("9695") && !LEI_REPRIS_A_L_INSEE.has(lei)) || LEI_CONTROLES_DANS_SIRENE.has(lei);
    return insee ? "insee" : LEI_CONTROLES_EN_TCHEQUIE.has(lei) ? "ares" : "gleif";
  }
  if (host === COMPANIES_HOUSE) {
    // The register keeps the profile page itself; the accounts and the control statements are filed by the company.
    return role !== "lien" && /^\/company\/[0-9A-Z]{8}$/.test(pathname) ? "companies-house" : ELLE_MEME;
  }
  return HOTES[host] ?? ELLE_MEME;
}

describe("the producer written beside each source of the three tables", () => {
  it("is the one its address and its use ask for", () => {
    const faux = citations.filter((c) => c.source.producteur !== producteurAttendu(c));
    expect(faux.map((c) => `${dire(c)} : attendu ${producteurAttendu(c)}`)).toEqual([]);
  });

  it("is in the list, and the list holds no producer that nothing cites", () => {
    const cites = new Set(citations.map((c) => c.source.producteur));
    expect([...cites].filter((p) => !Object.hasOwn(producteurs, p))).toEqual([]);
    expect(Object.keys(producteurs).filter((p) => !cites.has(p))).toEqual([]);
    // Each one is told in one French sentence, as the published table shows it.
    for (const [cle, phrase] of Object.entries(producteurs)) expect(phrase, cle).toMatch(/^\p{Lu}[^\n]+\.$/u);
  });

  it("names every address and every LEI of the exceptions of this file, so that none outlives its use", () => {
    const hotes = new Set(citations.map((c) => new URL(c.source.url).host));
    expect(Object.keys(HOTES).filter((h) => !hotes.has(h))).toEqual([]);
    for (const lei of [...LEI_REPRIS_A_L_INSEE, ...LEI_CONTROLES_DANS_SIRENE, ...LEI_CONTROLES_EN_TCHEQUIE]) {
      expect(
        citations.some((c) => c.source.url.includes(lei)),
        lei,
      ).toBe(true);
    }
  });
});

/** What says who a company is, who runs a network, who runs a relay: the sources that are counted together. */
const groupes: readonly (readonly [string, readonly Source[]])[] = [
  ...Object.entries(societes).map(([cle, s]) => [cle, s.sources] as const),
  ...Object.entries(reseaux).map(([asn, r]) => [`AS${asn}`, r.sources] as const),
  ...relais.map((f) => [`relais ${f.id}`, f.sources_societe ?? []] as const),
];
const producteursDe = (sources: readonly Source[]): Set<string> => new Set(sources.map((s) => s.producteur));

/** The registers of companies that a record of this table can cite. */
const REGISTRES = ["insee", "ares", "companies-house", "colorado", "asic", "impots-japon"];

/**
 * An LEI record is checked in a register, which it names (« validatedAt », read in GLEIF on 23/12/2026). Beside a
 * register, it is a second producer only when it was checked in another one: here, each pair and that other register.
 */
const CONTROLES_AILLEURS: Readonly<Record<string, string>> = {
  "529900FNDVTQJOVVPZ19": "RA000192, registre du commerce français",
  "549300WESL03YASJ5X58": "RA000192, registre du commerce français",
  "969500C1KK5OLNWK1S69": "RA000192, registre du commerce français",
  "549300CJMQNCA0U4TS33": "RA000192, registre du commerce français",
  "549300HZV4CQ560BAK81": "RA001129, registre national des entreprises",
  "894500K9Z3G1QDER1X57": "RA000192, registre du commerce français",
  "549300ED3CTVUO9NLV84": "RA000192, registre du commerce français",
  "5493001EZOOA66PTBR68": "RA000192, registre du commerce français",
  "98450099007CB40BCA52": "RA000432, registre du commerce luxembourgeois",
  "984500C4BDA7A9584A97": "RA000638, registre de l'Utah",
  "549300VEPON2LO0AKS81": "RA000192, registre du commerce français",
  VGRQXHF3J8VDLUA7XE92: "RA000628, registre de New York",
};

describe("two producers that are one hand", () => {
  it("counts an LEI record beside a register only when it was checked in another register, named here", () => {
    const vus = new Map<string, string>();
    for (const [ou, sources] of groupes) {
      const p = producteursDe(sources);
      if (!p.has("gleif") || !REGISTRES.some((r) => p.has(r))) continue;
      for (const s of sources)
        if (s.producteur === "gleif") vus.set(/[0-9A-Z]{18}[0-9]{2}/.exec(s.url)?.[0] ?? s.url, ou);
    }
    // One missing here: read its « validatedAt »; the register cited beside it means one producer, that register.
    expect(
      [...vus].filter(([lei]) => !Object.hasOwn(CONTROLES_AILLEURS, lei)).map(([lei, ou]) => `${ou} : ${lei}`),
    ).toEqual([]);
    expect(Object.keys(CONTROLES_AILLEURS).filter((lei) => !vus.has(lei))).toEqual([]);
  });

  it("never lets IPtoASN and the RIPE be the only two producers: for a European network, they are one base", () => {
    for (const [ou, sources] of groupes)
      expect([...producteursDe(sources)].sort(), ou).not.toEqual(["iptoasn", "ripe"]);
  });

  it("names, in a network's source from a register, the holder the row writes; without one, the note tells the former", () => {
    for (const [asn, r] of Object.entries(reseaux)) {
      const lettres = (t: string): string =>
        t
          .toLowerCase()
          .normalize("NFD")
          .replace(/[^a-z0-9]/g, "");
      const registres = r.sources.filter((s) => s.producteur === "iptoasn" || s.producteur === "ripe");
      for (const s of registres) expect(lettres(s.titre), `AS${asn}`).toContain(lettres(r.titulaire_registre));
      // The copy of the register that still names the former holder is no proof of the new one: it is told, not counted.
      if (registres.length === 0) expect("note" in r ? r.note : "", `AS${asn}`).toContain("ancien titulaire");
    }
  });

  it("never lets the chair of a company, read in Sirene, confirm a link that another document tells", () => {
    // A chair is not a holding: alone, it keeps the weak links written before the rule; beside a document, it would
    // make two producers of one fact and an unearned « confirmé ».
    for (const [cle, s] of Object.entries(societes)) {
      if (s.mere === null || s.mere === MERE_INCONNUE) continue;
      const producteursDuLien = new Set(s.sources_mere.map((x) => x.producteur));
      if (producteursDuLien.has("insee")) expect([...producteursDuLien], cle).toEqual(["insee"]);
    }
  });

  it("never confirms who holds a company with the group's words alone", () => {
    for (const [cle, s] of Object.entries(societes)) {
      if (s.sources_mere.length === 0) continue;
      const dehors = s.sources_mere.filter((x) => x.producteur !== ELLE_MEME);
      if (niveauSources(s.sources_mere) === "confirmé") expect(dehors.length, cle).toBeGreaterThan(0);
    }
  });
});

/** Who speaks once, in a dated document; a register speaks on the day it is read. */
const DOCUMENTS = new Set([ELLE_MEME, "autorite-de-la-concurrence", "arcep", "cnil", "commission-europeenne", "boe"]);
/** An old date that does not make an old source: a text still in force, or the year of something else. */
const SANS_AGE: Readonly<Record<string, string>> = {
  "conseil-de-l-europe": "son Statut, toujours en vigueur",
  AS13223: "le Statut du Conseil de l'Europe, toujours en vigueur",
  AS766: "le décret royal qui donne ses statuts à Red.es, toujours en vigueur",
  "societe-civile-tressin-927791624": "des statuts, toujours en vigueur",
  "bdev-groupe-numains": "ses derniers statuts déposés, toujours en vigueur",
  "ip-max": "l'année de sa création, dite par une page sans date",
  AS25091: "l'année de sa création, dite par une page sans date",
  "oderland-webbhotell-ab": "l'année de sa création, dite par une page sans date",
};

/**
 * The latest date a title gives (a year alone: its last day), without the days it was read, filed or seen online; the day
 * of its filing when it gives no other.
 */
function dateDuTitre(titre: string): string | null {
  const sansLecture = titre.replace(/(?:en ligne|lue?s?) le \d{2}\/\d{2}\/\d{4}/g, "");
  return derniereDate(sansLecture.replace(/déposée?s? le \d{2}\/\d{2}\/\d{4}/g, "")) ?? derniereDate(sansLecture);
}
function derniereDate(t: string): string | null {
  const jours = [...t.matchAll(/(\d{2})\/(\d{2})\/(\d{4})/g)].map((m) => `${m[3]}-${m[2]}-${m[1]}`);
  const annees = [...t.matchAll(/(?<![\d/.-])((?:19|20)\d{2})(?![\d/])/g)].map((m) => `${m[1]}-12-31`);
  return [...jours, ...annees].sort().at(-1) ?? null;
}
const deuxAnsAvant = (jour: string): string => `${Number(jour.slice(0, 4)) - 2}${jour.slice(4)}`;

describe("the age of a second source", () => {
  it("reads the date of a document in its title", () => {
    expect(dateDuTitre("Une société, communiqué du 04/12/2023")).toBe("2023-12-04");
    expect(dateDuTitre("Une société, 10-K de l'exercice 2025 (couverture)")).toBe("2025-12-31");
    expect(dateDuTitre("« © 2007–2026 Une société », en ligne le 23/12/2026")).toBe("2026-12-31");
    expect(dateDuTitre("Une page (en ligne le 23/12/2026), n° 2005/023926/07")).toBeNull();
    // A deed filed late keeps the day it was signed.
    expect(dateDuTitre("INPI : statuts au 23/12/2024 (déposés le 02/04/2025, page 1)")).toBe("2024-12-23");
    expect(dateDuTitre("INPI : statuts (déposés le 15/02/2019, article 7)")).toBe("2019-02-15");
  });

  it("never lets a document of more than two years make an identity, a network or a relay « confirmé »", () => {
    const vieux = groupes.filter(([, sources]) => {
      if (producteursDe(sources).size < 2) return false;
      const recents = sources.filter((s) => {
        const date = DOCUMENTS.has(s.producteur) ? dateDuTitre(s.titre) : null;
        return date === null || date >= deuxAnsAvant(s.lu_le);
      });
      return producteursDe(recents).size < 2;
    });
    expect(vieux.map(([ou]) => ou).sort()).toEqual(Object.keys(SANS_AGE).sort());
  });
});

describe("the company behind each relay", () => {
  it("has its own level, from its own sources", () => {
    const niveaux = Object.fromEntries(relais.map((f) => [f.id, [f.societe, niveauSources(f.sources_societe ?? [])]]));
    expect(niveaux).toEqual({
      cloudflare: ["cloudflare-inc", "confirmé"],
      fastly: ["fastly-inc", "confirmé"],
      akamai: ["akamai-international-bv", "confirmé"],
      imperva: ["imperva-inc", "confirmé"],
      radware: ["radware-ltd", "confirmé"],
      f5: ["f5-inc", "confirmé"],
      "orange-cdn": ["orange", "confirmé"],
      bunny: ["bunnyway", "confirmé"],
      gcore: ["g-core-labs-sa", "confirmé"],
      // It has no network of its own that a registry would name: its own pages stand alone.
      ogo: ["ogo-security", "probable"],
    });
  });

  it("rests on its own documents and, to be « confirmé », on a source outside the group that names it for this very network", () => {
    for (const f of relais) {
      const p = new Set((f.sources_societe ?? []).map((s) => s.producteur));
      expect(p.has(ELLE_MEME), f.id).toBe(true);
      if (niveauSources(f.sources_societe ?? []) !== "confirmé") continue;
      expect(
        [...p].some((x) => ["ripe", "iptoasn", "torix", "namex", "bix"].includes(x)),
        f.id,
      ).toBe(true);
    }
  });
});

describe("the registers of companies outside Europe (fiches 96 to 98)", () => {
  it("asks the American registers for named fields only, never for a person", () => {
    const lues = citations.filter((c) => ["texas", "colorado"].includes(c.source.producteur));
    expect(lues.length).toBeGreaterThan(0);
    for (const c of lues) {
      const champs = new URL(c.source.url).searchParams.get("$select");
      expect(champs, dire(c)).not.toBeNull();
      // Their full rows hold a company's agent, often a person: no field of an agent, an officer or a first name.
      expect(champs, dire(c)).not.toMatch(/agent|officer|first|last|middle|suffix|\*/i);
    }
  });

  it("reads one company of the Japanese and Australian registers at a time, by its number", () => {
    for (const c of citations) {
      if (c.source.producteur === "impots-japon") expect(c.source.url, dire(c)).toMatch(/selHouzinNo=\d{13}$/);
      if (c.source.producteur === "asic") expect(c.source.url, dire(c)).toMatch(/\d{9}/);
    }
  });
});
