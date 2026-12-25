// What the pages read of a few sites (lib/donnees/sites-servis.ts, lib/donnees/ministere-lecture.ts): a record that is not
// published leaves the page to its index; a file that cannot be read is an error, never a page made with less that the CDN
// would keep. The reader of the data is replaced; nothing is read from the network. Made-up names (RFC 2606).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { domainesServis } from "@/lib/donnees/ministere-lecture";
import { sitesServis } from "@/lib/donnees/sites-servis";

const jour = vi.hoisted(() => ({
  etat: "ok",
  societes: { statut: "ok", donnees: {} } as { statut: string; donnees?: unknown },
  fiches: new Map<string, { statut: string; donnees?: unknown }>(),
}));
vi.mock("@/lib/donnees/lecture", () => ({
  lecteur: {
    etat: async () => ({ statut: jour.etat, date: "2026-12-24" }),
    fichier: async () => jour.societes,
  },
}));
vi.mock("@/lib/donnees/fiches", () => ({
  fiche: async (_: unknown, dossier: string, cle: string) =>
    jour.fiches.get(`${dossier}/${cle}`) ?? { statut: "absent" },
}));

const ok = (donnees: unknown) => ({ statut: "ok", donnees });
const WEB = {
  etat: "ok",
  categorie: "France",
  horsUE: false,
  exploitants: [{ role: "hébergé par", societe: "alpha" }],
};
beforeEach(() => {
  jour.etat = "ok";
  jour.societes = ok({});
  jour.fiches = new Map([
    ["domaines/ville.example", ok({ domaine: "ville.example", nomWeb: "www.ville.example" })],
    ["noms/www.ville.example", ok(WEB)],
  ]);
});
const lire = () => sitesServis(["ville.example"]);

describe("the records of the few sites of a page", () => {
  it("are read, and left out when the day does not publish one of them", async () => {
    expect((await lire())?.exploitants.get("ville.example")).toEqual(["alpha"]);
    jour.fiches.delete("noms/www.ville.example");
    expect(await lire()).toBeNull();
    jour.fiches.clear();
    expect(await lire()).toBeNull();
  });

  it("are left out behind a closed door, or before the index of the operators is published", async () => {
    jour.societes = { statut: "absent" };
    expect(await lire()).toBeNull();
    jour.societes = ok({});
    jour.etat = "porte fermée";
    expect(await lire()).toBeNull();
  });

  it("stop the page when a file cannot be read, or is not what it should be", async () => {
    for (const casse of [
      () => (jour.etat = "indisponible"),
      () => (jour.societes = { statut: "indisponible" }),
      () => (jour.societes = ok("illisible")),
      () => jour.fiches.set("domaines/ville.example", { statut: "indisponible" }),
      () => jour.fiches.set("noms/www.ville.example", { statut: "indisponible" }),
    ]) {
      const avant = { etat: jour.etat, societes: jour.societes, fiches: new Map(jour.fiches) };
      casse();
      await expect(lire()).rejects.toThrow("indisponibles");
      Object.assign(jour, avant);
    }
  });
});

describe("a site of a ministry", () => {
  it("carries the disagreement of the two measures of the day", async () => {
    const lu = async () => (await domainesServis(["ville.example"], "2026-12-24"))?.[0];
    expect((await lu())?.desaccord).toBeUndefined();
    jour.fiches.set("noms/www.ville.example", ok({ ...WEB, categorie: "non déterminé", raison: "desaccord" }));
    expect(await lu()).toMatchObject({ societe: "alpha", categorie: "non déterminé", motif: null, desaccord: true });
  });
});
