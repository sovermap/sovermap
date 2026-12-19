// The Radiographie of a domain, prepared at build (components/pages/Radiographie.tsx) and its Expert view, the one view
// computed on demand (components/pages/RadiographieVue.tsx): what each answers before it shows anything. The page prepared
// at build takes no query; an address that is not the site's own is « not found » (the route's dynamicParams = false does
// the same for any value the build did not prepare); a record that cannot be read is an error, never a page. The reader of
// the data and Next's own navigation functions are replaced; nothing is read from the network.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { metadonneesRadiographie, PageRadiographie } from "@/components/pages/Radiographie";
import { metadonneesRadiographieVue, PageRadiographieVue } from "@/components/pages/RadiographieVue";

const donnees = vi.hoisted(() => ({
  etat: "ok" as "ok" | "porte fermée",
  fiches: new Map<string, unknown>(),
  lectures: [] as string[],
}));

vi.mock("@/lib/donnees/lecture", () => ({
  lecteur: {
    etat: async () =>
      donnees.etat === "ok"
        ? {
            statut: "ok",
            donnees: { date: "2026-12-02", statut: "ok", jours: 1, sommes: {}, brut: {} },
            date: "2026-12-02",
          }
        : { statut: "porte fermée" },
    fichier: async (chemin: string) => {
      donnees.lectures.push(chemin);
      return { statut: "absent" };
    },
  },
}));
vi.mock("@/lib/donnees/fiches", () => ({
  fiche: async (_lire: unknown, dossier: string, cle: string) => {
    donnees.lectures.push(`${dossier}/${cle}`);
    const valeur = donnees.fiches.get(`${dossier}/${cle}`);
    if (valeur === undefined) return { statut: "absent" };
    if (valeur === "indisponible") return { statut: "indisponible" };
    return { statut: "ok", donnees: valeur, date: "2026-12-02" };
  },
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (adresse: string) => {
    throw new Error(`REDIRECT 307 ${adresse}`);
  },
  permanentRedirect: (adresse: string) => {
    throw new Error(`REDIRECT 308 ${adresse}`);
  },
}));

const environnement = { ...process.env };
beforeEach(() => {
  process.env["SITE_PUBLIC"] = "open";
  process.env["SITE_INDEXING"] = "open";
  donnees.etat = "ok";
  donnees.fiches.clear();
  donnees.lectures.length = 0;
});
afterEach(() => {
  process.env = { ...environnement };
});

const params = (domaine: string) => ({ params: Promise.resolve({ domaine }) });
const vue = (domaine: string, requete: Record<string, string>) => ({
  params: Promise.resolve({ domaine }),
  searchParams: Promise.resolve(requete),
});
const issue = async (promesse: Promise<unknown>) => {
  try {
    await promesse;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
  return "aucun échec";
};

describe("the Radiographie prepared at build", () => {
  it("answers « not found » to a domain that is not written the way the prepared addresses are, before any read", async () => {
    for (const brut of ["NUAGE.example", "nuage.example.", "pas un nom", "a%20b.example", "-x.example"]) {
      expect(await issue(PageRadiographie({ langue: "fr", ...params(brut) })), brut).toBe("NOT_FOUND");
    }
    expect(donnees.lectures).toEqual([]);
  });

  it("answers « not found » behind a closed door, and to a domain the day does not publish", async () => {
    donnees.etat = "porte fermée";
    expect(await issue(PageRadiographie({ langue: "fr", ...params("nuage.example") }))).toBe("NOT_FOUND");
    donnees.etat = "ok";
    expect(await issue(PageRadiographie({ langue: "fr", ...params("inconnu.example") }))).toBe("NOT_FOUND");
  });

  it("answers « not found » in English to a domain beyond the « État » perimeter, whose French page is the one there is", async () => {
    donnees.fiches.set("domaines/mairie.example", { domaine: "mairie.example", perimetre: "hors État" });
    expect(await issue(PageRadiographie({ langue: "en", ...params("mairie.example") }))).toBe("NOT_FOUND");
  });

  it("fails, never answers a page, when the record cannot be read: a build keeps the day before's site", async () => {
    donnees.fiches.set("domaines/panne.example", "indisponible");
    expect(await issue(PageRadiographie({ langue: "fr", ...params("panne.example") }))).toMatch(/indisponibles/);
  });

  it("takes no query: its props are the route's value only", () => {
    // A prepared page that read its query would be computed at each visit (tests/pages-preparees.test.ts).
    expect(PageRadiographie.length).toBe(1);
    expect(metadonneesRadiographie.length).toBe(2);
  });

  it("leaves metadata empty for an address that is no domain, and says nothing of one it does not know", async () => {
    expect(await metadonneesRadiographie("fr", params("NUAGE.example"))).toEqual({});
    expect(donnees.lectures).toEqual([]);
    const inconnue = await metadonneesRadiographie("fr", params("inconnu.example"));
    expect(inconnue.robots).toEqual({ index: false, follow: true });
  });
});

describe("the Expert view of a Radiographie", () => {
  it("answers a 308 to the address of the page prepared at build when its address has no key, before any read", async () => {
    for (const requete of [{}, { mode: "simple" }, { mode: "expert", n: "1" }, { n: "1" }, { mode: "Expert" }]) {
      const attendu =
        requete.mode === "expert" ? "/radiographie/nuage.example?mode=expert" : "/radiographie/nuage.example";
      expect(
        await issue(PageRadiographieVue({ langue: "fr", ...vue("nuage.example", requete) })),
        JSON.stringify(requete),
      ).toBe(`REDIRECT 308 ${attendu}`);
    }
    expect(await issue(PageRadiographieVue({ langue: "en", ...vue("nuage.example", { mode: "simple" }) }))).toBe(
      "REDIRECT 308 /en/radiographie/nuage.example",
    );
    expect(donnees.lectures).toEqual([]);
  });

  it("redirects a domain written in capitals to its own, and answers « not found » to what is no domain", async () => {
    expect(await issue(PageRadiographieVue({ langue: "fr", ...vue("NUAGE.example", { mode: "expert" }) }))).toBe(
      "REDIRECT 308 /radiographie/nuage.example?mode=expert",
    );
    expect(await issue(PageRadiographieVue({ langue: "fr", ...vue("pas un nom", { mode: "expert" }) }))).toBe(
      "NOT_FOUND",
    );
  });

  it("answers « not found » to a domain the day does not publish, and has empty metadata for an address that is not clean", async () => {
    expect(await issue(PageRadiographieVue({ langue: "fr", ...vue("inconnu.example", { mode: "expert" }) }))).toBe(
      "NOT_FOUND",
    );
    expect(await metadonneesRadiographieVue("fr", vue("nuage.example", { mode: "simple" }))).toEqual({});
    expect(await metadonneesRadiographieVue("fr", vue("nuage.example", {}))).toEqual({});
    expect(await metadonneesRadiographieVue("fr", vue("NUAGE.example", { mode: "expert" }))).toEqual({});
  });

  it("has the canonical address of the simple view in its metadata", async () => {
    donnees.fiches.set("domaines/nuage.example", { domaine: "nuage.example", perimetre: "État" });
    const simple = await metadonneesRadiographie("fr", params("nuage.example"));
    const expert = await metadonneesRadiographieVue("fr", vue("nuage.example", { mode: "expert" }));
    expect(expert.alternates?.canonical).toBe(simple.alternates?.canonical);
    expect(expert.title).toBe(simple.title);
  });
});
