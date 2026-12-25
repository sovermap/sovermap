// Who serves the sites of a commune, of a group of communes or of a council (lib/donnees/sites-servis.ts), and the table
// that says it: the operators, then the seat with its country; the seat alone when a record is missing, never an error.
// Made-up names (RFC 2606).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Domaines } from "@/components/territoires/Domaines";
import type { IndexSocietes, SocieteIndex } from "@/lib/donnees/radiographie";
import { type SitesServis, sitesServis, sitesServisDe, SITES_LUS } from "@/lib/donnees/sites-servis";
import type { DomaineTerritoire } from "@/lib/donnees/territoires";
import type { EnregistrementNom } from "@/pipeline/publication";
import { texteSeul } from "@/scripts/lib/audit-pages";

const societe = (nom: string, pays: string, categorie: SocieteIndex["categorie"]): SocieteIndex => ({
  nom,
  pays,
  mere: null,
  paysMere: null,
  paysRetenu: pays,
  categorie,
  maillons: [],
  controle: null,
  mereCherchee: null,
  domaines: 0,
});
const SOCIETES: IndexSocietes = new Map([
  ["alpha", societe("Alpha SAS", "FR", "France")],
  ["beta", societe("Beta Inc.", "US", "hors d'Europe")],
]);
const web = (plus: Partial<EnregistrementNom> = {}): EnregistrementNom =>
  ({
    nom: "www.ville.example",
    etat: "ok",
    categorie: "France",
    horsUE: false,
    exploitants: [{ role: "hébergé par", societe: "alpha" }],
    ...plus,
  }) as unknown as EnregistrementNom;

const tableau = (domaines: readonly DomaineTerritoire[], servis: SitesServis | null, langue: "fr" | "en" = "fr") =>
  renderToStaticMarkup(createElement(Domaines, { domaines, titre: "t", langue, etat: new Set<string>(), servis }));
const lignes = (html: string) =>
  [...html.matchAll(/<td[^>]*>(.*?)<\/td>/g)].map((m) =>
    texteSeul((m[1] ?? "").replaceAll("</p><p", "</p> | <p")).replaceAll("\u00a0", " "),
  );

describe("who serves the few sites of a territory", () => {
  it("is read in the record of each site: its operators once each, its seat, whether it answers", () => {
    const lu = sitesServisDe(
      [
        { domaine: "ville.example", web: web({ exploitants: [...web().exploitants, ...web().exploitants] }) },
        { domaine: "muette.example", web: web({ etat: "nxdomain", categorie: "non déterminé", exploitants: [] }) },
      ],
      SOCIETES,
    );
    expect(lu?.exploitants.get("ville.example")).toEqual(["alpha"]);
    expect(lu?.sites).toEqual([
      { domaine: "ville.example", categorie: "France", horsUE: false, repond: true, raison: null },
      { domaine: "muette.example", categorie: "non déterminé", horsUE: false, repond: false, raison: null },
    ]);
  });

  it("is nothing as soon as one record is missing or was not published whole", () => {
    for (const fautif of [null, web({ reduit: true }), web({ tronque: true })])
      expect(
        sitesServisDe(
          [
            { domaine: "ville.example", web: web() },
            { domaine: "autre.example", web: fautif },
          ],
          SOCIETES,
        ),
      ).toBeNull();
  });

  it("is not read for no site, nor beyond a few", async () => {
    expect(await sitesServis([])).toBeNull();
    expect(await sitesServis(Array.from({ length: SITES_LUS + 1 }, (_, i) => `ville-${i}.example`))).toBeNull();
  });

  it("stands in the table before the seat and its country, each operator linked to its page", () => {
    const lu = sitesServisDe(
      [
        { domaine: "a.example", web: web() },
        {
          domaine: "b.example",
          web: web({
            categorie: "hors d'Europe",
            horsUE: true,
            exploitants: [
              { role: "diffusé par", societe: "beta" },
              { role: "hébergé par", societe: "alpha" },
            ] as unknown as EnregistrementNom["exploitants"],
          }),
        },
        { domaine: "c.example", web: web({ etat: "nxdomain", categorie: "non déterminé", exploitants: [] }) },
        {
          domaine: "d.example",
          web: web({ categorie: "non déterminé", raison: "exploitant-inconnu", exploitants: [] }),
        },
      ],
      SOCIETES,
    );
    const html = tableau(lu?.sites ?? [], lu);
    expect(html).toContain('href="/societes/alpha"');
    expect(html).toContain("<span>Exploitant</span> <span>Siège retenu</span>");
    expect(lignes(html)).toEqual([
      "Alpha SAS | France",
      "Beta Inc., Alpha SAS | États-Unis · hors de l’Union",
      "ne répond pas ce jour-là",
      "exploitant inconnu | inconnu",
    ]);
    expect(tableau(lu?.sites ?? [], lu, "en")).toContain('href="/en/societes/alpha"');
  });

  it("is left out when it was not read: the seat alone, as before", () => {
    const html = tableau(
      [{ domaine: "a.example", categorie: "France", horsUE: false, repond: true, raison: null }],
      null,
    );
    expect(html).not.toContain("Exploitant");
    expect(lignes(html)).toHaveLength(1);
  });
});
