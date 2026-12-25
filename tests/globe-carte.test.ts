import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMANDE, prendreLaCarte, sceneFixe } from "../components/globe/carte";

const reponse = {} as Response;
let auChargement: (() => void)[];
let demandes: { adresse: unknown; priorite: unknown }[];

/** Un navigateur de rechange : `appareil` complète ce que dit `navigator`. */
function navigateur(appareil: object = {}, webgl = true) {
  vi.stubGlobal("navigator", { hardwareConcurrency: 8, deviceMemory: 8, ...appareil });
  vi.stubGlobal("window", webgl ? { WebGL2RenderingContext: class {} } : {});
}

beforeEach(() => {
  auChargement = [];
  demandes = [];
  vi.stubGlobal("addEventListener", (quoi: string, faire: () => void) => quoi === "load" && auChargement.push(faire));
  vi.stubGlobal("fetch", (adresse: unknown, options: { priority?: unknown }) => {
    demandes.push({ adresse, priorite: options.priority });
    return Promise.resolve(reponse);
  });
  navigateur();
});
afterEach(() => vi.unstubAllGlobals());

/** La ligne de script de la page, telle que le navigateur la lance. */
const demanderLaCarte = () => new Function(DEMANDE)();
const charger = () => auChargement.forEach((faire) => faire());

describe("la carte du globe vivant", () => {
  it("est demandée par la page une fois chargée, à la priorité la plus basse, et une seule fois", async () => {
    demanderLaCarte();
    expect(demandes).toEqual([]);
    charger();
    expect(demandes).toEqual([{ adresse: "/globe/carte.json", priorite: "low" }]);
    expect(await prendreLaCarte()).toBe(reponse);
    expect(demandes).toHaveLength(1);
  });

  it("est demandée par le globe quand la page n'a rien demandé : arrivée par un lien, ou retour sur l'accueil", async () => {
    expect(await prendreLaCarte()).toBe(reponse);
    expect(demandes).toHaveLength(1);
    demanderLaCarte();
    charger();
    await prendreLaCarte();
    expect(demandes).toHaveLength(2);
    // Une réponse ne se lit qu'une fois : le globe suivant demande la sienne.
    await prendreLaCarte();
    expect(demandes).toHaveLength(3);
  });

  it("n'est jamais demandée par la page quand la scène reste fixe", () => {
    const fixes: [string, object, boolean][] = [
      ["les données comptées", { connection: { saveData: true } }, true],
      ["deux processeurs", { hardwareConcurrency: 2 }, true],
      ["deux gigaoctets de mémoire", { deviceMemory: 2 }, true],
      ["pas de WebGL 2", {}, false],
    ];
    for (const [cas, appareil, webgl] of fixes) {
      navigateur(appareil, webgl);
      expect(sceneFixe(), cas).toBe(true);
      demanderLaCarte();
      charger();
      expect(demandes, cas).toEqual([]);
    }
    // Un navigateur qui ne dit rien de son appareil a le globe vivant.
    navigateur({ hardwareConcurrency: undefined, deviceMemory: undefined });
    expect(sceneFixe()).toBe(false);
  });

  it("la page et le globe ont la même règle, pour chaque appareil", () => {
    for (const saveData of [true, false, undefined])
      for (const hardwareConcurrency of [0, 1, 2, 3, 4, undefined])
        for (const deviceMemory of [0.5, 2, 4, undefined])
          for (const webgl of [true, false]) {
            navigateur(
              { connection: saveData === undefined ? undefined : { saveData }, hardwareConcurrency, deviceMemory },
              webgl,
            );
            auChargement = [];
            demandes = [];
            demanderLaCarte();
            charger();
            expect(demandes.length === 0, JSON.stringify({ saveData, hardwareConcurrency, deviceMemory, webgl })).toBe(
              sceneFixe(),
            );
          }
  });

  it("un échec est dit au globe, qui garde l'image fixe", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new Error("coupure")));
    demanderLaCarte();
    charger();
    await expect(prendreLaCarte()).rejects.toThrow("coupure");
  });
});
