// What the weekly re-reading would change among the State's sites (scripts/relecture/effet.ts): counted on the three things
// that have a published figure. Only documentation values (RFC 2606, RFC 5398).
import { describe, expect, it } from "vitest";
import type { EnregistrementDomaine, EnregistrementNom, Hote } from "../pipeline/publication";
import type { ReferentielAs, ReferentielSocietes } from "../pipeline/societes";
import type { Referentiels } from "../scripts/historique/rejouer";
import { sitesTouches } from "../scripts/relecture/effet";

const source = (producteur: string) => ({
  titre: "Une fiche",
  url: `https://${producteur}.example/fiche`,
  lu_le: "2026-12-10",
  producteur,
});
const societe = (pays: string, producteurs: string[]) => ({
  nom: "Une société",
  pays,
  mere: null,
  sources: producteurs.map(source),
  sources_mere: producteurs.map(source),
});
/** A French host, an American one and a Dutch one; `us` and `fr`: the producers that still support the first two. */
const tables = ({ us = ["un", "deux"], fr = ["un", "deux"] } = {}): Referentiels => ({
  cdn: { version: "9.9", fournisseurs: [] },
  tableAs: {
    version: "9.9",
    as: Object.fromEntries(
      (["fr", "us", "nl"] as const).map((cle, i) => [
        String(64496 + i),
        { societe: cle, titulaire_registre: cle.toUpperCase(), sources: [source("un"), source("deux")] },
      ]),
    ),
  } as unknown as ReferentielAs,
  societes: {
    version: "9.9",
    producteurs: { un: { nom: "Un" }, deux: { nom: "Deux" } },
    societes: { fr: societe("FR", fr), us: societe("US", us), nl: societe("NL", ["un", "deux"]) },
  } as unknown as ReferentielSocietes,
});
const [FR, US, NL] = [64496, 64497, 64498];

const hotes = (...as: (number | null)[]) =>
  as.map((n, i) => ({ hote: `h${i}.example`, etat: n === null ? "echec" : "ok", as: n === null ? [] : [n] }) as Hote);
type Couches = { web?: number; ns?: Hote[]; mx?: Hote[] };
function jour(sites: Record<string, Couches>) {
  const domaines = Object.entries(sites).map(
    ([domaine, { ns = [], mx = [] }]) =>
      ({
        domaine,
        nomWeb: `www.${domaine}`,
        serveursDeNoms: { hotes: ns },
        messagerie: { hotes: mx },
      }) as unknown as EnregistrementDomaine,
  );
  const noms = new Map(
    Object.entries(sites).map(([domaine, { web = FR }]) => [
      `www.${domaine}`,
      {
        nom: `www.${domaine}`,
        etat: "ok",
        cname: [],
        cdn: null,
        familleEnEchec: null,
        reseaux: [{ as: web, plage: null, niveau: "confirmé" }],
        controle: { resolveur: "quad9", accord: true },
      } as unknown as EnregistrementNom,
    ]),
  );
  return { domaines, noms };
}

describe("the State's sites that new marks would change", () => {
  const sites = jour({
    "web.example": { web: US },
    "noms.example": { ns: hotes(US, FR) },
    "courrier.example": { mx: hotes(US) },
    "deux.example": { web: US, ns: hotes(US) },
    "ailleurs.example": { web: NL, ns: hotes(FR), mx: hotes(NL, null) },
  });

  it("are counted by their web name, their name servers and their mail servers, each site once", () => {
    expect(sitesTouches(sites, tables(), tables())).toEqual([]);
    expect(sitesTouches(sites, tables(), tables({ us: ["un"] }))).toEqual([
      "web.example",
      "noms.example",
      "courrier.example",
      "deux.example",
    ]);
  });

  it("leave out the servers whose verdict stays the same: the farthest seat decides, a silent server says nothing", () => {
    // The French host falls to one producer: the servers that also depend on the American one keep their verdict.
    const mixtes = jour({
      "mixte.example": { web: US, ns: hotes(US, FR) },
      "france.example": { web: US, ns: hotes(FR, null) },
      "muet.example": { web: US, mx: hotes(null) },
    });
    expect(sitesTouches(mixtes, tables(), tables({ fr: ["un"] }))).toEqual(["france.example"]);
  });
});
