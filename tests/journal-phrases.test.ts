// A change of the journal is a readable sentence, never the collection's raw fields. Made-up
// companies and domains (RFC 2606), the documentation AS 64496 (RFC 5398).
import { describe, expect, it } from "vitest";
import type { Changement } from "@/lib/donnees/journal";
import type { IndexSocietes, SocieteIndex } from "@/lib/donnees/radiographie";
import { lireCote, phraseDuChangement } from "@/lib/journal-phrases";

const societe = (nom: string, pays: string, paysRetenu: string | null): SocieteIndex => ({
  nom,
  pays,
  mere: null,
  paysMere: null,
  paysRetenu,
  categorie: "France",
  maillons: [],
  controle: null,
  mereCherchee: null,
  domaines: 1,
});
const SOCIETES: IndexSocietes = new Map([
  ["alpha", societe("Alpha", "FR", "FR")],
  ["beta", societe("Beta, Inc.", "US", "US")],
  ["gamma", societe("Gamma", "FR", "US")],
  ["delta", societe("Delta", "CH", null)],
  ["epsilon", societe("Direction des exemples (DEX)", "FR", "FR")],
  ["zeta", societe("ZETA (groupement d’intérêt public)", "FR", "FR")],
]);
const changement = (couche: Changement["couche"], avant: string, apres: string): Changement => ({
  domaine: "mairie.example",
  couche,
  avant,
  apres,
});
// The French spaces before « : » and « ; » are non-breaking: read them as plain ones here.
const dire = (c: Changement, langue: "fr" | "en" = "fr") => phraseDuChangement(c, SOCIETES, langue).replace(/\s/g, " ");

describe("a change of the journal, said in a sentence", () => {
  it("reads the collection's signature: operators, CDN, number of servers", () => {
    expect(lireCote("adresses", "France|false|alpha|")).toEqual({
      cles: ["alpha"],
      cdn: false,
      reseau: "",
      serveurs: 0,
      muets: 0,
      repartition: "alpha",
    });
    expect(lireCote("adresses", "hors d'Europe|true|beta|cdn-x")).toEqual({
      cles: ["beta"],
      cdn: true,
      reseau: "cdn-x",
      serveurs: 0,
      muets: 0,
      repartition: "beta",
    });
    expect(lireCote("messagerie", "France|false|alpha;alpha;")).toEqual({
      cles: ["alpha", ""],
      cdn: false,
      reseau: "",
      serveurs: 3,
      muets: 1,
      repartition: "alpha;alpha;",
    });
  });

  it("says who hosted and who delivers, with the seats' countries", () => {
    const c = changement("adresses", "France|false|alpha|", "hors d'Europe|true|beta|cdn-x");
    expect(dire(c)).toBe("hébergé par Alpha (France), puis diffusé par Beta, Inc. (États-Unis, hors UE)");
    expect(dire(c, "en")).toBe(
      "hosted by Alpha (France), then delivered by Beta, Inc. (United States, outside the EU)",
    );
  });

  it("names the parent's seat when it counts, and a parent not found", () => {
    expect(dire(changement("messagerie", "x|false|gamma", "non déterminé|true|delta"))).toBe(
      "courriel reçu par Gamma (France, maison mère aux États-Unis, hors UE), puis par Delta (Suisse, hors UE, maison mère non trouvée)",
    );
  });

  it("says a network with no company, and a server with no operator", () => {
    expect(dire(changement("serveursDeNoms", "x|false|AS64496", "x|false|alpha;"))).toBe(
      "serveurs de noms tenus par un réseau dont l’exploitant n’est pas connu (AS64496), puis par Alpha (France), avec 1 serveur sur 2 sans exploitant identifié",
    );
  });

  it("says what moved when the operators stayed the same", () => {
    expect(dire(changement("messagerie", "France|false|alpha;alpha", "France|false|alpha;alpha;alpha"))).toBe(
      "courriel reçu par Alpha (France) : 3 serveurs au lieu de 2",
    );
    expect(dire(changement("messagerie", "France|false|alpha;alpha", "France|false|alpha"))).toMatch(
      / : 1 serveur au lieu de 2$/,
    );
    expect(dire(changement("messagerie", "France|false|alpha", "France|false|alpha;alpha"), "en")).toMatch(
      /: 2 servers instead of one$/,
    );
    expect(dire(changement("serveursDeNoms", "x|true|alpha;beta", "x|true|beta;alpha"))).toBe(
      "serveurs de noms tenus par Alpha (France) et Beta, Inc. (États-Unis, hors UE) : seul leur ordre a changé",
    );
    expect(dire(changement("messagerie", "x|true|alpha;alpha;beta", "x|true|alpha;beta;beta"), "en")).toContain(
      ": only the way they share the servers has changed",
    );
    expect(dire(changement("messagerie", "France|false|alpha;alpha", "x|false|alpha;alpha"))).toBe(
      "courriel reçu par Alpha (France) : seul le classement du siège retenu a changé",
    );
    expect(dire(changement("adresses", "x|false|alpha|cdn-x", "x|false|alpha|cdn-y"))).toBe(
      "diffusé par Alpha (France) : seul le réseau de diffusion a changé",
    );
    expect(dire(changement("messagerie", "x|true|alpha,beta;gamma", "x|true|alpha;beta,gamma"))).toContain(
      "seule leur répartition entre les serveurs a changé",
    );
  });

  // Seen on 06/12 (a silent name server, a truncated record): neither is a new operator.
  it("never makes a new operator out of a silent server or a missing detail", () => {
    expect(dire(changement("serveursDeNoms", "x|false|alpha;alpha", "x|false|alpha;"))).toBe(
      "serveurs de noms tenus par Alpha (France) : 1 serveur sur 2 sans exploitant identifié",
    );
    expect(dire(changement("serveursDeNoms", "x|false|alpha;", "x|false|alpha"), "en")).toBe(
      "name servers run by Alpha (France): every server is linked to an operator again",
    );
    expect(dire(changement("serveursDeNoms", "x|false|alpha;alpha;alpha", "x|false|alpha;;"))).toBe(
      "serveurs de noms tenus par Alpha (France) : 2 serveurs sur 3 sans exploitant identifié",
    );
    expect(dire(changement("messagerie", "x|false|", "x|false|alpha"))).toBe(
      "courriel reçu par Alpha (France) : la mesure d’avant ne donnait pas l’exploitant",
    );
    expect(dire(changement("messagerie", "x|false|alpha", "x|false|"))).toBe(
      "courriel reçu par Alpha (France) : la mesure de ce jour-là ne donne pas l’exploitant",
    );
  });

  it("counts the servers with no operator beside the others", () => {
    const phrase = dire(
      changement("serveursDeNoms", "France|null|AS64496;alpha;;;", "x|null|AS64496;alpha;beta;alpha;alpha"),
    );
    expect(phrase).toContain(" et Alpha (France), avec 3 serveurs sur 5 sans exploitant identifié, puis par ");
    // Three operators: « A, B et C », never « A et B et C ».
    expect(phrase).toMatch(/\(AS64496\), Alpha \(France\) et Beta, Inc\. \(États-Unis, hors UE\)$/);
  });

  it("keeps the parent's seat of a company that is gone from the day's index", () => {
    // F5 Networks SARL is French, its parent American: both are said, from the referential.
    expect(dire(changement("adresses", "x|true|f5-networks-sarl|", "x|false|alpha|"))).toContain(
      "maison mère aux États-Unis, hors UE",
    );
  });

  it("reads a key that the table no longer holds with the operator that took its place", () => {
    const phrase = dire(changement("serveursDeNoms", "x|true|nsone-inc;nsone-inc|", "x|false|alpha;alpha|"));
    expect(phrase).toMatch(/IBM|International Business Machines/);
    expect(phrase).toContain("États-Unis");
  });

  it("names a public body as a sentence does: its article, its acronym, and never two brackets side by side", () => {
    const c = changement("adresses", "x|false|epsilon|", "x|false|zeta|");
    expect(dire(c)).toBe("hébergé par la DEX (France), puis par ZETA (France)");
    expect(dire(c, "en")).toBe("hosted by DEX (France), then by ZETA (France)");
  });

  it("never shows a raw field", () => {
    for (const langue of ["fr", "en"] as const)
      for (const couche of ["adresses", "serveursDeNoms", "messagerie"] as const)
        expect(dire(changement(couche, "France|false|inconnue|", "non déterminé|true|alpha|"), langue)).not.toMatch(
          /\||true|false|inconnue/,
        );
  });
});
