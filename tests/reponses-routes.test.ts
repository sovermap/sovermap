// Tests that RUN the two readers of the day's figures that the pages of answers have (chantier 4, G.2, G.4): the page of
// answers (components/pages/Reponses.tsx) and /llms.txt (app/llms.txt/route.ts), against a made-up reader of the day's
// files: the door, a state that is absent or unreadable, a file that does not read, and the answer that is never kept.
import { beforeEach, describe, expect, it, vi } from "vitest";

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
const societe = {
  nom: "Société",
  pays: "FR",
  mere: null,
  paysMere: null,
  paysRetenu: null,
  categorie: "non déterminé",
  maillons: [],
  controle: null,
  domaines: 1,
};
const FICHIERS: Record<string, unknown> = {
  "agregats/chiffres.json": {
    chiffreTitre: { auMoinsPourcent: 10.7, domaines: 1435, probablePourcent: 6.3, nonDeterminePourcent: 22 },
  },
  "index/ministeres.json": { "00000000-0000-4000-8000-000000000001": { nom: "Ministère A", domaines: ["a.gouv.fr"] } },
  "index/exploitants.json": { a: societe, b: societe },
  "index/pays.json": { US: { domaines: 10, domainesEtat: 7 }, FR: { domaines: 30, domainesEtat: 12 } },
};
/** The reader answers each file, except the ones the test takes away or makes unreadable. */
function lire(sauf: Record<string, "indisponible" | "absent"> = {}) {
  lecteur.fichier.mockImplementation(async (chemin: string) => {
    const defaut = sauf[chemin];
    if (defaut !== undefined) return { statut: defaut };
    return chemin in FICHIERS ? { statut: "ok", donnees: FICHIERS[chemin], date: "2026-12-04" } : { statut: "absent" };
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

  it("gives the page its figures, in the page's language, and reads only the files the page names", async () => {
    lecteur.etat.mockResolvedValue(etat(true));
    lire();
    const page = await rendre();
    expect(page.props.donnees).toEqual({
      jour: "04/12/2026",
      domaines: "1 435",
      auMoins: "10,7 %",
      probable: "6,3 %",
      nonDetermine: "22,0 %",
      mereNonTrouvee: "0,0\u202f%",
      ministeres: "1",
      exploitants: "2",
      etatsUnis: "7",
      france: "12",
    });
    // « Citer » names the reference and the headline figure: no other file than the headline's.
    lecteur.fichier.mockClear();
    const citer = await rendre(fr.citer);
    expect(citer.props.donnees.reference).toBe(REFERENCE);
    expect(lecteur.fichier.mock.calls.map(([chemin]) => chemin)).toEqual(["agregats/chiffres.json"]);
  });

  it("says there is no reference to cite yet on a day that is not published, and is still a page", async () => {
    lecteur.etat.mockResolvedValue(etat(false));
    lire();
    const citer = await rendre(fr.citer);
    expect(citer.props.donnees.reference).toBe("La référence à écrire paraît quand l’état du jour est publié.");
  });
});

describe("/llms.txt (app/llms.txt/route.ts)", () => {
  const demander = (adresse = "https://sovermap.example/llms.txt") => GET(new Request(adresse));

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

  it("answers a 308 to its own address to any query, with nothing read", async () => {
    const reponse = await demander("https://sovermap.example/llms.txt?utm_source=x");
    expect(reponse.status).toBe(308);
    expect(reponse.headers.get("Location")).toBe("/llms.txt");
    expect(lecteur.etat).not.toHaveBeenCalled();
  });
});
