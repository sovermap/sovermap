import { describe, expect, it, vi } from "vitest";
import { fr } from "../lib/i18n/fr";
import { ADRESSES_PORTE, type Attendu } from "../lib/porte";
import { PASSAGES_DU_PARE_FEU, REFUS_DU_PARE_FEU } from "../lib/robots-ia";
import { securityTxt } from "../lib/securite-txt";
import { enArrierePlan, scriptNavigateur } from "../scripts/lib/porte-navigateur";

// The browser script of the door's list must run on its own (no reference to a module) and judge every answer the
// way probe:prod does. Here it runs against a simulated site that gives every closed-door answer but one.
type Faux = { status: number; type: string; contentType: string; texte: string; entetes?: Record<string, string> };

const bonneReponse = (attendu: Attendu, origineImage = "https://site.example"): Faux => {
  const r = (status: number, contentType: string, texte: string) => ({ status, type: "basic", contentType, texte });
  switch (attendu) {
    case "attente":
      return r(
        200,
        "text/html",
        `<link rel="icon" href="/icon.svg"/><link rel="apple-touch-icon" href="/apple-touch-icon.png"/>` +
          `<meta property="og:image" content="${origineImage}/partage.png"/>` +
          `<h1>${fr.site.question}</h1><p>${fr.attente.title}</p><p>${fr.attente.status}</p>`,
      );
    case "attente-rsc":
      return r(200, "text/x-component", `0:["${fr.attente.status}"]`);
    case "robots-ferme":
      return r(200, "text/plain", "User-Agent: *\nDisallow: /\n");
    case "plan-vide":
      return r(200, "application/xml", "<urlset></urlset>");
    case "fichier":
      return r(200, "image/svg+xml", "<svg></svg>");
    case "security-txt":
      return r(200, "text/plain; charset=utf-8", securityTxt(new Date()));
    case "introuvable":
      return r(404, "text/html", `<h1>${fr.notFound.title}</h1>`);
    case "refusee":
      return r(400, "text/plain", "INVALID_IMAGE_OPTIMIZE_REQUEST");
  }
};

type Resultat = {
  origine: string;
  version: string;
  adresses: number;
  checkpoint: string | null;
  ecarts: string[];
  pareFeu: string[];
};

// The firewall's refusal of each request of REFUS_DU_PARE_FEU, asked after the door's list.
const REFUS: Faux[] = REFUS_DU_PARE_FEU.map(() => ({
  status: 403,
  type: "basic",
  contentType: "text/plain",
  texte: "Forbidden",
  entetes: { "x-vercel-mitigated": "deny" },
}));

/** Each request of the script, as it asked it (the review of PR 11). */
type Appel = { chemin: string; init: RequestInit };

async function executer(fausses: Faux[], appels: Appel[] = []): Promise<Resultat> {
  let n = 0;
  const fetch = async (chemin: string, init: RequestInit) => {
    appels.push({ chemin, init });
    const f = fausses[n] ?? bonneReponse("introuvable");
    n += 1;
    const entete = (nom: string) => (nom === "content-type" ? f.contentType : (f.entetes?.[nom] ?? null));
    return { status: f.status, type: f.type, headers: { get: entete }, text: async () => f.texte };
  };
  const document = { querySelector: () => ({ getAttribute: () => "abc1234" }) };
  const location = { origin: "https://site.example" };
  const corps = `return ${scriptNavigateur(0).replace(/^await /, "")};`;
  const AsyncFunction = Object.getPrototypeOf(async () => undefined).constructor as new (
    ...args: string[]
  ) => (...valeurs: unknown[]) => Promise<Resultat>;
  return new AsyncFunction("fetch", "document", "location", corps)(fetch, document, location);
}

describe("the browser script of the door's list (point 01 of chantier 2)", () => {
  it("finds nothing when every address gets the closed door's answer, and the firewall refuses its requests", async () => {
    const appels: Appel[] = [];
    const resultat = await executer([...ADRESSES_PORTE.map((a) => bonneReponse(a.attendu)), ...REFUS], appels);
    expect(resultat).toEqual({
      origine: "https://site.example",
      version: "abc1234",
      adresses: ADRESSES_PORTE.length,
      checkpoint: null,
      ecarts: [],
      pareFeu: [],
    });
    // The firewall's requests come last, those it must refuse then those it must let through, each with its headers
    // (« RSC: 0 » for the fourth) and its method (GET when it names none), no redirect followed.
    expect(appels).toHaveLength(ADRESSES_PORTE.length + REFUS_DU_PARE_FEU.length + PASSAGES_DU_PARE_FEU.length);
    expect(appels.slice(ADRESSES_PORTE.length)).toEqual(
      [...REFUS_DU_PARE_FEU, ...PASSAGES_DU_PARE_FEU].map((r) => ({
        chemin: r.chemin,
        init: { cache: "no-store", redirect: "manual", headers: { ...r.entetes }, method: r.methode ?? "GET" },
      })),
    );
    expect(appels.slice(ADRESSES_PORTE.length).map((a) => a.init.method)).toEqual(
      expect.arrayContaining(["POST", "OPTIONS", "HEAD"]),
    );
  });

  it("names a request of the site that the firewall refuses (the fresh review of PR 13)", async () => {
    const refusee: Faux = {
      status: 403,
      type: "basic",
      contentType: "text/plain",
      texte: "Forbidden",
      entetes: { "x-vercel-mitigated": "deny" },
    };
    const resultat = await executer([
      ...ADRESSES_PORTE.map((a) => bonneReponse(a.attendu)),
      ...REFUS,
      refusee,
      { status: 200, type: "basic", contentType: "text/html", texte: "" },
    ]);
    expect(resultat.pareFeu).toEqual([
      `${PASSAGES_DU_PARE_FEU[0]?.chemin} (RSC: 1) répond 403, x-vercel-mitigated deny : le pare-feu refuse une demande du site`,
    ]);
  });

  it("names each request that the firewall lets through, with what it read (the review of PR 11)", async () => {
    const resultat = await executer(ADRESSES_PORTE.map((a) => bonneReponse(a.attendu)));
    expect(resultat.ecarts).toEqual([]);
    expect(resultat.pareFeu).toHaveLength(REFUS_DU_PARE_FEU.length);
    expect(resultat.pareFeu[0]).toBe(
      "/?__proto__=sonde répond 404, x-vercel-mitigated absent : pas le refus du pare-feu (403, deny)",
    );
    expect(resultat.pareFeu[3]).toBe(
      "/?_rsc=sonde (RSC: 0) répond 404, x-vercel-mitigated absent : pas le refus du pare-feu (403, deny)",
    );
    // A method other than GET is named.
    const post = REFUS_DU_PARE_FEU.findIndex((r) => r.methode === "POST");
    expect(resultat.pareFeu[post]).toBe(
      "POST / répond 404, x-vercel-mitigated absent : pas le refus du pare-feu (403, deny)",
    );
  });

  it("names the address that answers otherwise, as probe:prod would", async () => {
    const i = ADRESSES_PORTE.findIndex((a) => a.chemin === "/globe/monde.json" && a.entetes === undefined);
    const fausses = ADRESSES_PORTE.map((a, j) =>
      j === i ? { status: 200, type: "basic", contentType: "application/json", texte: "{}" } : bonneReponse(a.attendu),
    );
    const resultat = await executer(fausses);
    expect(resultat.ecarts).toEqual(["/globe/monde.json répond 200, pas 404"]);
  });

  it("refuses a share image on a local server when the page is online", async () => {
    const resultat = await executer(ADRESSES_PORTE.map((a) => bonneReponse(a.attendu, "http://localhost:3101")));
    expect(resultat.ecarts).toEqual(["/ : l'image de partage pointe vers une adresse locale ou non https"]);
  });

  it("stops on Vercel's Security Checkpoint, neither green nor red", async () => {
    const fausses = ADRESSES_PORTE.map((a, j) =>
      j === 3
        ? {
            status: 403,
            type: "basic",
            contentType: "text/html",
            texte: "",
            entetes: { "x-vercel-mitigated": "challenge" },
          }
        : bonneReponse(a.attendu),
    );
    const resultat = await executer(fausses);
    expect(resultat.checkpoint).toBe(ADRESSES_PORTE[3]?.chemin);
    expect(resultat.ecarts).toEqual([]);
    expect(resultat.pareFeu).toEqual([]);
  });

  it("names a checkpoint with its method, so that « OPTIONS / » is not taken for the home", async () => {
    const i = REFUS_DU_PARE_FEU.findIndex((r) => r.methode === "OPTIONS");
    const defi: Faux = {
      status: 403,
      type: "basic",
      contentType: "text/html",
      texte: "",
      entetes: { "x-vercel-mitigated": "challenge" },
    };
    const resultat = await executer([
      ...ADRESSES_PORTE.map((a) => bonneReponse(a.attendu)),
      ...REFUS.map((f, j) => (j === i ? defi : f)),
    ]);
    expect(resultat.checkpoint).toBe("OPTIONS /");
    expect(resultat.pareFeu).toEqual([]);
  });

  it("asks one second apart by default, in both of its loops", () => {
    expect(scriptNavigateur().split("derniere + 1000 - Date.now()")).toHaveLength(3);
  });

  it("is written in ASCII only, so that copying it by hand loses no character", () => {
    const script = scriptNavigateur();
    expect([...script].every((c) => c.charCodeAt(0) < 128)).toBe(true);
    // The texts keep their non-breaking space and apostrophes, escaped.
    expect(script).toContain("Qui h\\u00e9berge l\\u2019\\u00c9tat\\u00a0?");
  });

  it("runs in the background of the tab with « --arriere-plan », its result left in window.__porte", async () => {
    const enFond = enArrierePlan(scriptNavigateur(0));
    expect([...enFond].every((c) => c.charCodeAt(0) < 128)).toBe(true);
    const fenetre: { __porte?: unknown } = {};
    const fausses: Faux[] = [
      ...ADRESSES_PORTE.map((a) => bonneReponse(a.attendu)),
      ...REFUS,
      ...PASSAGES_DU_PARE_FEU.map(() => ({ status: 200, type: "basic", contentType: "text/html", texte: "" })),
    ];
    let n = 0;
    const fetch = async () => {
      const f = fausses[n] ?? bonneReponse("introuvable");
      n += 1;
      const entete = (nom: string) => (nom === "content-type" ? f.contentType : (f.entetes?.[nom] ?? null));
      return { status: f.status, type: f.type, headers: { get: entete }, text: async () => f.texte };
    };
    const document = { querySelector: () => ({ getAttribute: () => "abc1234" }) };
    const location = { origin: "https://site.example" };
    // The generated script, run as the browser tool runs it (no outside text in it).
    const lancer = new Function("window", "fetch", "document", "location", enFond) as (...v: unknown[]) => void;
    lancer(fenetre, fetch, document, location);
    expect(fenetre.__porte).toBe("en cours");
    // A second launch while the first runs does nothing: one pass at a time (the review of PR 12).
    lancer(fenetre, fetch, document, location);
    await vi.waitFor(() => expect(fenetre.__porte).not.toBe("en cours"));
    expect(fenetre.__porte).toMatchObject({
      adresses: ADRESSES_PORTE.length,
      checkpoint: null,
      ecarts: [],
      pareFeu: [],
    });
    expect(n).toBe(fausses.length);
    // A failure is said in window.__porte, never lost.
    const enPanne = async () => {
      throw new Error("réseau");
    };
    lancer(fenetre, enPanne, document, location);
    await vi.waitFor(() => expect(fenetre.__porte).not.toBe("en cours"));
    expect(fenetre.__porte).toBe("erreur : Error: réseau");
    expect(() => enArrierePlan("(async () => 1)()")).toThrow();
  });
});
