// The official ranges of the relays: each format is read as its supplier writes it, a file of another shape is refused
// (the last copy then serves), and the table of the relays and the list of the files say the same thing.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { detecterCdn, type ReferentielCdn } from "./cdn";
import { LISTES_DES_RELAIS, lireListeDeRelais, plagesDesRelais, type ListeDeRelais } from "./plages-relais";
import { SOURCES } from "./telechargements";

const cdn = JSON.parse(readFileSync("referentiels/cdn.json", "utf8")) as ReferentielCdn;
const liste = (source: string): ListeDeRelais => {
  const l = LISTES_DES_RELAIS.find((x) => x.source === source);
  if (l === undefined) throw new Error(source);
  return l;
};

const GEOFEED = [
  "# Example Inc. Geofeed, last updated 2026-12-14",
  "192.0.2.0/24,,,,",
  "198.51.100.0/24,FR,FR-IDF,Paris, # a point of presence",
  "198.51.100.0/24,FR,,,",
  "203.0.113.0/28,US,US-WA,Seattle,",
  "2001:DB8:1::/48,,,,",
  "2001:db8:2::/48,DE,,,",
  "2001:db8:3::/48,DE,,,",
  "2001:db8:4:5::/64,DE,,,",
  "0.0.0.0/0,,,,",
  "",
].join("\r\n");

const article = (texte: string) => JSON.stringify({ title: "Allowlisting", topic_html: texte });
const LIGNES = ["192.0.2.0/24", "198.51.100.0/24", "203.0.113.0/24", "2001:db8::/32", "2001:db8:1::/48"];

describe("the official ranges of the relays", () => {
  it("reads a geofeed (RFC 8805): the ranges only, each one once, never a place nor a single machine", () => {
    expect(lireListeDeRelais(liste("plages-f5"), GEOFEED)).toEqual([
      "192.0.2.0/24",
      "198.51.100.0/24",
      "2001:db8:1::/48",
      "2001:db8:2::/48",
      "2001:db8:3::/48",
    ]);
  });

  it("reads the table of a documentation article, and none of its other addresses", () => {
    const tableau = `<h1>IPs</h1><p>Allow these, and never 0.0.0.0/0:</p><table>${LIGNES.map((l) => `<tr><td>${l}</td></tr>`).join("")}</table><p>198.51.100.7/32 192.0.2.1</p>`;
    expect(lireListeDeRelais(liste("plages-imperva"), article(tableau))).toEqual(LIGNES);
  });

  it("reads one range per line, and Fastly's own format", () => {
    expect(lireListeDeRelais(liste("cloudflare-ipv4"), "192.0.2.0/24\n\npas-une-plage\n198.51.100.0/24")).toEqual([
      "192.0.2.0/24",
      "198.51.100.0/24",
    ]);
    expect(
      lireListeDeRelais(liste("fastly"), '{"addresses":["203.0.113.0/24"],"ipv6_addresses":["2001:db8:1::/48"]}'),
    ).toEqual(["203.0.113.0/24", "2001:db8:1::/48"]);
  });

  it("refuses a file that is not the list any more, or that is too large", () => {
    expect(() => lireListeDeRelais(liste("plages-f5"), "<!doctype html><title>Moved</title>")).toThrow("trop peu");
    expect(() => lireListeDeRelais(liste("plages-imperva"), "<html>")).toThrow();
    expect(() => lireListeDeRelais(liste("plages-imperva"), JSON.stringify({ title: "x" }))).toThrow("sans texte");
    expect(() => lireListeDeRelais(liste("plages-imperva"), article(LIGNES.slice(0, 2).join(" ")))).toThrow("trop peu");
    expect(() => lireListeDeRelais(liste("fastly"), '{"addresses":"203.0.113.0/24"}')).toThrow();
    expect(() => lireListeDeRelais(liste("cloudflare-ipv4"), " ".repeat(1024 * 1024 + 1))).toThrow("trop long");
    const trop = Array.from({ length: 2_001 }, (_, i) => `2001:db8:${i.toString(16)}::/48`).join("\n");
    expect(() => lireListeDeRelais(liste("cloudflare-ipv6"), trop)).toThrow("trop");
  });

  it("groups the files of one relay, and leaves out the one that does not read", () => {
    const fichiers: Record<string, string> = {
      "cloudflare-ipv4": "192.0.2.0/24",
      "cloudflare-ipv6": "2001:db8::/32",
      fastly: "<html>",
      "plages-f5": GEOFEED,
    };
    const plages = plagesDesRelais((source) => fichiers[source] ?? null);
    expect(Object.keys(plages)).toEqual(["cloudflare", "f5"]);
    expect(plages["cloudflare"]?.plages).toEqual(["192.0.2.0/24", "2001:db8::/32"]);
    expect(plages["cloudflare"]?.source).toBe("https://www.cloudflare.com/ips-v4, https://www.cloudflare.com/ips-v6");
    expect(plagesDesRelais(() => null)).toEqual({});
  });

  it("proves the relay of an address by the range the supplier publishes", () => {
    const plages = plagesDesRelais((source) => (source === "plages-f5" ? GEOFEED : null));
    expect(detecterCdn([], ["198.51.100.9"], [], cdn, plages)).toMatchObject({
      id: "f5",
      methode: "plage",
      niveau: "confirmé",
      preuve: "plage 198.51.100.0/24 de la liste officielle",
    });
    expect(detecterCdn([], ["203.0.113.9"], [], cdn, plages)).toBeNull();
  });

  it("says the same lists as the table of the relays, both ways, and downloads each of them", () => {
    const cles = (l: { relais: string; url: string; format: string }) => `${l.relais} ${l.format} ${l.url}`;
    const dansLaTable = cdn.fournisseurs.flatMap((f) =>
      (f.listes_plages ?? []).map((l) => cles({ relais: f.id, url: l.url, format: l.format })),
    );
    expect(LISTES_DES_RELAIS.map(cles).sort()).toEqual(dansLaTable.sort());
    for (const l of LISTES_DES_RELAIS)
      expect(SOURCES.find((s) => s.id === l.source)).toMatchObject({ fiche: 27, url: l.url, frequence: l.frequence });
  });
});
