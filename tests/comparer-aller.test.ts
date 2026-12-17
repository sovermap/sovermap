// The answer that sends two ministries to the page of their pair (chantier 8, D.2): it reads no data, puts the pair in the
// order of its page, and sends back nothing but addresses written as a ministry's.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { reponseAller } from "@/lib/comparer-aller";

const ORIGINE = "https://exemple.test";
const aller = (langue: "fr" | "en", requete: string) =>
  reponseAller(langue, `${ORIGINE}/ministeres/comparer/aller${requete}`);
const lieu = (r: Response) => r.headers.get("location");

describe("the way to the page of a pair", () => {
  const avant = process.env["SITE_PUBLIC"];
  beforeEach(() => {
    process.env["SITE_PUBLIC"] = "open";
  });
  afterEach(() => {
    if (avant === undefined) delete process.env["SITE_PUBLIC"];
    else process.env["SITE_PUBLIC"] = avant;
  });

  it("sends the pair to its page in the order of the two addresses, whichever way they were chosen", () => {
    const a = aller("fr", "?a=ministere-de-la-culture&b=ministere-de-l-interieur");
    const b = aller("fr", "?b=ministere-de-la-culture&a=ministere-de-l-interieur");
    expect(a.status).toBe(307);
    expect(lieu(a)).toBe("/ministeres/comparer/ministere-de-l-interieur/ministere-de-la-culture");
    expect(lieu(b)).toBe(lieu(a));
    expect(lieu(aller("en", "?a=ministere-de-la-culture&b=ministere-de-l-interieur"))).toBe(
      "/en/ministeres/comparer/ministere-de-l-interieur/ministere-de-la-culture",
    );
  });

  it("sends one ministry, or the same one twice, to its own page, and nothing to the form", () => {
    expect(lieu(aller("fr", "?a=ministere-de-la-culture"))).toBe("/ministeres/comparer/ministere-de-la-culture");
    expect(lieu(aller("fr", "?b=ministere-de-la-culture"))).toBe("/ministeres/comparer/ministere-de-la-culture");
    expect(lieu(aller("fr", "?a=ministere-de-la-culture&b=ministere-de-la-culture"))).toBe(
      "/ministeres/comparer/ministere-de-la-culture",
    );
    expect(lieu(aller("en", ""))).toBe("/en/ministeres/comparer");
  });

  it("never sends back what is not written as a ministry's address (no open redirect, no injection)", () => {
    for (const mauvais of [
      "https://autre.example/",
      "//autre.example",
      "../etat",
      "a b",
      "%0d%0aSet-Cookie:x=1",
      "<script>",
      "MINISTERE",
      "a".repeat(101),
    ]) {
      const r = aller("fr", `?a=${encodeURIComponent(mauvais)}&b=ministere-de-la-culture`);
      expect(lieu(r), mauvais).toBe("/ministeres/comparer/ministere-de-la-culture");
      expect(lieu(aller("fr", `?a=${encodeURIComponent(mauvais)}`)), mauvais).toBe("/ministeres/comparer");
    }
  });

  it("is kept a day by the CDN, never by the browser, and answers « not found » behind a closed door", () => {
    expect(aller("fr", "?a=x&b=y").headers.get("vercel-cdn-cache-control")).toBe("max-age=86400");
    expect(aller("fr", "?a=x&b=y").headers.get("cache-control")).toBeNull();
    process.env["SITE_PUBLIC"] = "closed";
    const fermee = aller("fr", "?a=x&b=y");
    expect(fermee.status).toBe(404);
    expect(lieu(fermee)).toBeNull();
  });
});
