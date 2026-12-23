// Tests that RUN the two readers of the day's figures that the pages of answers have: the page of
// answers (components/pages/Reponses.tsx) and /llms.txt (app/llms.txt/route.ts), against a made-up reader of the day's
// files: the door, a state that is absent or unreadable, a file that does not read, and the answer that is never kept.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CleDonnee } from "@/lib/textes";
import { fichiersDesFiches } from "./fiches-essai";

const lecteur = vi.hoisted(() => ({ etat: vi.fn(), fichier: vi.fn() }));
vi.mock("@/lib/donnees/lecture", () => ({ lecteur }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  permanentRedirect: (adresse: string) => {
    throw new Error(`NEXT_REDIRECT ${adresse}`);
  },
}));
vi.mock("next/server", () => ({ connection: async () => undefined }));

import { PageDeReponses } from "@/components/pages/Reponses";
import { GET } from "@/app/llms.txt/route";
import * as fr from "@/lib/i18n/fr-textes";
import { CACHE_PLANS } from "@/lib/referencement";

const REFERENCE = "Sovermap, état publié du 2026-12-04, https://sovermap.com/donnees, Licence Ouverte 2.0.";
const etat = (publie: boolean) => ({
  statut: "ok",
  date: "2026-12-04",
  donnees: {
    date: "2026-12-04",
    statut: publie ? "publie" : "preparation",
    jours: 1,
    sommes: {},
    brut: publie ? { citer: REFERENCE } : {},
  },
});
const societe = (nom: string, domaines: number, pays = "FR") => ({
  nom,
  pays,
  mere: null,
  paysMere: null,
  paysRetenu: pays,
  categorie: pays === "FR" ? "France" : "hors d'Europe",
  maillons: [],
  controle: "Capital dispersé.",
  domaines,
});
/** The State's sites of the day, the company that serves each of them and where its headquarters is. */
const SITES = [
  ["un.gouv.example", "a", "France"],
  ["deux.gouv.example", "a", "France"],
  ["trois.gouv.example", "b", "hors d'Europe"],
] as const;
const repartition = { horsUE: 5, france: 30, ueHorsFrance: 2, nonDetermine: 3, neRepondPas: 0 };
const FICHIERS: Record<string, unknown> = {
  "agregats/chiffres.json": {
    chiffreTitre: { auMoinsPourcent: 10.7, domaines: 1435, probablePourcent: 6.3, nonDeterminePourcent: 22 },
  },
  "index/ministeres.json": { "00000000-0000-4000-8000-000000000001": { nom: "Ministère A", domaines: ["a.gouv.fr"] } },
  "index/exploitants.json": { a: societe("Alpha SAS", 30), b: societe("Beta Inc.", 10, "US") },
  "index/domaines.json": {
    domaines: [...SITES.map(([d]) => [d, 1, "2026-12-04"]), ["mairie.example", 0, "2026-12-04"]],
  },
  "index/territoires.json": {
    regions: { "53": { nom: "Bretagne", domaines: 40, conseil: [], repartition } },
    departements: { "35": { nom: "Ille-et-Vilaine", region: "53", domaines: 40, conseil: [], repartition } },
    groupements: {},
  },
};
/** The records of the same sites, in the files the collection cuts them into. */
const FICHES: Record<string, unknown> = Object.fromEntries(fichiersDesFiches(SITES));
/** The reader answers each file, except the ones the test takes away or makes unreadable. */
function lire(sauf: Record<string, "indisponible" | "absent"> = {}) {
  lecteur.fichier.mockImplementation(async (chemin: string) => {
    const defaut = sauf[chemin];
    if (defaut !== undefined) return { statut: defaut };
    const donnees = FICHIERS[chemin] ?? FICHES[chemin];
    return donnees === undefined ? { statut: "absent" } : { statut: "ok", donnees, date: "2026-12-04" };
  });
}

beforeEach(() => {
  vi.unstubAllEnvs();
  lecteur.etat.mockReset();
  lecteur.fichier.mockReset();
  vi.stubEnv("SITE_PUBLIC", "open");
  vi.stubEnv("SITE_INDEXING", "open");
});

const rendre = (page = fr.questionsFrequentes) =>
  PageDeReponses({ page, langue: "fr", searchParams: Promise.resolve({}) });
/** The files read, the records of the sites aside (« noms/… », « domaines/… »). */
const lus = () =>
  [...new Set(lecteur.fichier.mock.calls.map(([chemin]) => String(chemin)))].filter((c) =>
    /^(agregats|index)\//.test(c),
  );

describe("the page of answers (components/pages/Reponses.tsx)", () => {
  it("reads nothing behind a closed door: « not found »", async () => {
    vi.stubEnv("SITE_PUBLIC", "closed");
    await expect(rendre()).rejects.toThrow("NEXT_NOT_FOUND");
    expect(lecteur.etat).not.toHaveBeenCalled();
  });

  it("is « not found » when the day is not published or the door of the data is closed", async () => {
    lire();
    for (const statut of ["absent", "porte fermée"]) {
      lecteur.etat.mockResolvedValue({ statut });
      await expect(rendre()).rejects.toThrow("NEXT_NOT_FOUND");
    }
  });

  it("is an error, never a page kept without its figures, when the state or a file the page names cannot be read", async () => {
    lecteur.etat.mockResolvedValue({ statut: "indisponible" });
    lire();
    await expect(rendre()).rejects.toThrow("données indisponibles");
    lecteur.etat.mockResolvedValue(etat(true));
    for (const chemin of Object.keys(FICHIERS)) {
      lire({ [chemin]: "indisponible" });
      await expect(rendre(), chemin).rejects.toThrow("données indisponibles");
    }
    // A file that reads but is not what it must be (no headline figure) is an error too.
    lecteur.fichier.mockImplementation(async () => ({ statut: "ok", donnees: {}, date: "2026-12-04" }));
    await expect(rendre()).rejects.toThrow("données indisponibles");
  });

  it("gives the page its answers, in the page's language, and reads only the files the page names", async () => {
    lecteur.etat.mockResolvedValue(etat(true));
    lire();
    const page = await rendre();
    const donnees = page.props.donnees as Record<CleDonnee, string>;
    const lisible = (cle: CleDonnee) => donnees[cle].replaceAll(/[\u00a0\u202f]/g, " ");
    expect(Object.fromEntries(Object.keys(donnees).map((cle) => [cle, lisible(cle as CleDonnee)]))).toMatchObject({
      jour: "4 décembre 2026",
      domaines: "1 435",
      auMoins: "10,7 %",
      probable: "6,3 %",
      nonDetermine: "22,0 %",
      mereNonTrouvee: "0,0 %",
      dansLUnion: "61,0 %",
      ministeres: "1",
      // The day has no record of the tax site, nor of the ministry's only site: said, never guessed.
      impots: "La mesure du site impots.gouv.fr n’est pas publiée pour ce jour.",
      sitesDesMinisteres: "Un seul site est mesuré. Le siège retenu n’est pas connu : l’exploitant n’a pas été trouvé.",
    });
    // The three sites of the State, read one by one: two in France, one in the United States; the town hall is not one.
    expect(lisible("paysEtatsUnis")).toMatch(
      /^Un seul des trois sites de l’État qui répondent .* est aux États-Unis\. Cet exploitant est Beta Inc\.$/,
    );
    expect(lisible("paysFrance")).toMatch(
      /^Deux des trois sites de l’État qui répondent .* est en France\. Cet exploitant est Alpha SAS\.$/,
    );
    expect(lisible("collectivites")).toMatch(
      /^En France, 40 sites de collectivités sont mesurés\. .* hors de l’Union pour 5 \(12,5 %\)\. /,
    );
    expect(lus().sort()).toEqual(Object.keys(FICHIERS).sort());
    // « Citer » names the reference and the headline figure: no other file than the headline's.
    lecteur.fichier.mockClear();
    const citer = await rendre(fr.citer);
    expect(citer.props.donnees.reference).toBe(REFERENCE);
    expect(lecteur.fichier.mock.calls.map(([chemin]) => chemin)).toEqual(["agregats/chiffres.json"]);
  });

  it("says that no local authority has a site yet when the day publishes no territory: a sentence, never a zero", async () => {
    lecteur.etat.mockResolvedValue(etat(true));
    lire({ "index/territoires.json": "absent" });
    expect((await rendre()).props.donnees.collectivites).toMatch(
      /^Aucun site n’est encore rattaché à une collectivité\./,
    );
    // An index that reads but gives no share is an error: the page never drops an answer in silence.
    lecteur.fichier.mockImplementation(async (chemin: string) =>
      chemin in FICHIERS
        ? {
            statut: "ok",
            donnees: chemin === "index/territoires.json" ? { regions: "aucune" } : FICHIERS[chemin],
            date: "2026-12-04",
          }
        : { statut: "absent" },
    );
    await expect(rendre()).rejects.toThrow("données indisponibles");
  });

  it("says there is no reference to cite yet on a day that is not published, and is still a page", async () => {
    lecteur.etat.mockResolvedValue(etat(false));
    lire();
    const citer = await rendre(fr.citer);
    expect(citer.props.donnees.reference).toBe("La référence à écrire paraît quand l’état du jour est publié.");
  });
});

describe("/llms.txt (app/llms.txt/route.ts)", () => {
  const demander = () => GET();

  it("is one sentence, with no read, while indexing is closed", async () => {
    vi.stubEnv("SITE_INDEXING", "closed");
    const reponse = await demander();
    expect(reponse.status).toBe(200);
    expect((await reponse.text()).trim().split("\n")).toHaveLength(3);
    expect(lecteur.etat).not.toHaveBeenCalled();
  });

  it("gives the day's figure and the reference, read from the data, shared an hour", async () => {
    lecteur.etat.mockResolvedValue(etat(true));
    lire();
    const reponse = await demander();
    const texte = await reponse.text();
    expect(reponse.headers.get("Cache-Control")).toBe(CACHE_PLANS);
    expect(reponse.headers.get("Content-Type")).toMatch(/^text\/plain/);
    expect(texte).toContain("## Le chiffre du jour");
    expect(texte).toContain("au moins 10,7 % des 1 435");
    expect(texte).toContain(REFERENCE);
    expect(texte).toContain("/releases/download/donnees-courant/");
  });

  it("is served without the figure, and never kept, when the day's data cannot be read", async () => {
    // The state, then the headline figure's file, unreadable; and a reader that throws.
    for (const essai of ["etat", "fichier", "ne-lit-pas", "lance"]) {
      lecteur.etat.mockReset();
      if (essai === "etat") {
        lecteur.etat.mockResolvedValue({ statut: "indisponible" });
        lire();
      } else if (essai === "fichier") {
        lecteur.etat.mockResolvedValue(etat(true));
        lire({ "agregats/chiffres.json": "indisponible" });
      } else if (essai === "ne-lit-pas") {
        lecteur.etat.mockResolvedValue(etat(true));
        lecteur.fichier.mockResolvedValue({ statut: "ok", donnees: {}, date: "2026-12-04" });
      } else {
        lecteur.etat.mockRejectedValue(new Error("GitHub ne répond pas"));
      }
      const reponse = await demander();
      const texte = await reponse.text();
      expect(reponse.status, essai).toBe(200);
      expect(reponse.headers.get("Cache-Control"), essai).toBe("no-store");
      expect(texte, essai).not.toContain("Le chiffre du jour");
      expect(texte, essai).not.toMatch(/[0-9],[0-9] ?%/);
      // The day's whole files are still there: an AI always finds them.
      expect(texte, essai).toContain("/releases/download/donnees-courant/sovermap-domains.csv");
    }
  });

  it("gives no reference when the day's state is not published, and a figure still", async () => {
    lecteur.etat.mockResolvedValue(etat(false));
    lire();
    const texte = await (await demander()).text();
    expect(texte).toContain("## Le chiffre du jour");
    expect(texte).not.toContain("À citer");
  });

  it("stops the build rather than prepare the file without its figure", async () => {
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    lecteur.etat.mockResolvedValue({ statut: "indisponible" });
    await expect(demander()).rejects.toThrow();
  });
});
