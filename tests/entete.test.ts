// What a page writes in its <head> (components/entete/EnTete.tsx) and what every page shares there
// (components/design/Document.tsx): the tags that the engines, the browsers and the shared links read, in both languages,
// open door and closed. The checks of the production read some of them as text (scripts/probe-production.ts,
// scripts/lib/porte-controle.ts, the workflows): a tag's name comes before its content. Nothing is read from the network.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PageIntrouvableVue } from "@/components/coque/CoqueVue";
import { Document } from "@/components/design/Document";
import { EnTete } from "@/components/entete/EnTete";
import { type EnTeteDePage, TYPES_PARTAGE } from "@/lib/entete";
import { en } from "@/lib/i18n/en";
import { PAGES_DE_TEXTE as TEXTES_EN } from "@/lib/i18n/en-textes";
import { fr } from "@/lib/i18n/fr";
import { mentionsLegales, mentionsLegalesAvec, PAGES_DE_TEXTE } from "@/lib/i18n/fr-textes";
import { enTeteDeTexte, enTeteEcrit, plan } from "@/lib/referencement";
import { ORIGINE as SITE } from "@/lib/site";

vi.mock("next/navigation", () => ({ useRouter: () => ({ prefetch: () => undefined }), usePathname: () => "/" }));

const OUVERT = { SITE_PUBLIC: "open", SITE_INDEXING: "open" };
const tete = (langue: "fr" | "en", entete: EnTeteDePage, env: Record<string, string> = OUVERT) =>
  renderToStaticMarkup(createElement(EnTete, { langue, entete: enTeteEcrit(entete, env) }));
/** The contents of the tags named `nom`, each written with its name first. */
const meta = (html: string, nom: string) =>
  [...html.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]*)"\/>/g)]
    .filter((m) => m[1] === nom)
    .map((m) => m[2]);
const liens = (html: string, rel: string) =>
  [...html.matchAll(/<link [^>]*>/g)].map((m) => m[0]).filter((l) => l.includes(`rel="${rel}"`));

const MINISTERE: EnTeteDePage = {
  titre: "Un ministère",
  description: "Ce que dit la page.",
  adresse: "/ministeres/un",
  partage: "ministere",
};

describe("the <head> of a page", () => {
  it("says its title, its description and its address once each, in its language", () => {
    for (const [langue, adresse] of [
      ["fr", "/ministeres/un"],
      ["en", "/en/ministeres/un"],
    ] as const) {
      const html = tete(langue, MINISTERE);
      expect(html.match(/<title>[^<]*<\/title>/g), langue).toEqual(["<title>Un ministère · Sovermap</title>"]);
      expect(meta(html, "description"), langue).toEqual(["Ce que dit la page."]);
      expect(liens(html, "canonical"), langue).toEqual([`<link rel="canonical" href="${SITE}${adresse}"/>`]);
    }
  });

  it("names both languages and the French one by default, the same on both sides", () => {
    const attendu = [
      `<link rel="alternate" hrefLang="fr" href="${SITE}/ministeres/un"/>`,
      `<link rel="alternate" hrefLang="en" href="${SITE}/en/ministeres/un"/>`,
      `<link rel="alternate" hrefLang="x-default" href="${SITE}/ministeres/un"/>`,
    ];
    expect(liens(tete("fr", MINISTERE), "alternate")).toEqual(attendu);
    expect(liens(tete("en", MINISTERE), "alternate")).toEqual(attendu);
  });

  it("names no other language for a page without a translation, or behind a closed door", () => {
    expect(liens(tete("fr", { ...MINISTERE, seule: true }), "alternate")).toEqual([]);
    const ferme = tete("fr", MINISTERE, {});
    expect(liens(ferme, "alternate")).toEqual([]);
    expect(liens(ferme, "canonical")).toHaveLength(1);
  });

  it("says one robots rule: the policy's behind an open door, closed to every engine until indexing opens", () => {
    expect(meta(tete("fr", MINISTERE), "robots")).toEqual(["index, follow"]);
    expect(meta(tete("fr", { ...MINISTERE, horsIndex: true }), "robots")).toEqual(["noindex, follow"]);
    expect(meta(tete("fr", MINISTERE, { SITE_PUBLIC: "open" }), "robots")).toEqual(["noindex, nofollow"]);
    expect(meta(tete("fr", MINISTERE, {}), "robots")).toEqual(["noindex, nofollow"]);
  });

  it("gives a shared link its card: the page's words, the image of its kind in its language, at its measured size", () => {
    for (const langue of ["fr", "en"] as const) {
      const mots = langue === "fr" ? fr : en;
      const html = tete(langue, MINISTERE);
      expect(meta(html, "og:title")).toEqual(["Un ministère · Sovermap"]);
      expect(meta(html, "og:description")).toEqual(["Ce que dit la page."]);
      expect(meta(html, "og:url")).toEqual([langue === "fr" ? `${SITE}/ministeres/un` : `${SITE}/en/ministeres/un`]);
      expect(meta(html, "og:locale")).toEqual([langue === "fr" ? "fr_FR" : "en_GB"]);
      expect(meta(html, "og:image")).toEqual([
        langue === "fr" ? `${SITE}/partage/ministere.png` : `${SITE}/partage/en/ministere.png`,
      ]);
      expect(meta(html, "og:image:width")).toEqual(["1200"]);
      expect(meta(html, "og:image:height")).toEqual(["630"]);
      const { etiquette, question } = mots.partage.ministere;
      expect(meta(html, "og:image:alt")).toEqual([mots.partage.alt(etiquette, question)]);
    }
    for (const type of TYPES_PARTAGE) {
      const html = tete("fr", { ...MINISTERE, partage: type });
      expect(meta(html, "og:image")).toEqual([`${SITE}/partage/${type}.png`]);
    }
  });

  it("gives the home page its own title and the site's description, at the address that the sitemap and the links give", () => {
    const html = tete("fr", { adresse: "/" });
    expect(html).toContain(`<title>${fr.meta.accueil}</title>`);
    expect(meta(html, "description")).toEqual([fr.site.description]);
    expect(liens(html, "canonical")).toEqual([`<link rel="canonical" href="${SITE}/"/>`]);
    expect(meta(html, "og:url")).toEqual([`${SITE}/`]);
    expect(plan(SITE, [{ chemin: "/" }])).toContain(`<loc>${SITE}/</loc>`);
    expect(tete("en", { adresse: "/" })).toContain(`<title>${en.meta.accueil}</title>`);
  });

  it("gives the waiting page of a closed door its own image, and announces the journal's feed on the journal", () => {
    const attente = tete("fr", { adresse: "/", attente: true }, {});
    expect(meta(attente, "og:image")).toEqual([`${SITE}/partage.png`]);
    expect(meta(attente, "og:image:alt")).toEqual([fr.attente.partage]);
    expect(tete("en", { titre: "Journal", adresse: "/journal", flux: true })).toContain(
      `type="application/atom+xml" href="${SITE}/en/journal/flux.xml" title="${en.journal.flux.titre}"/>`,
    );
    expect(tete("fr", MINISTERE)).not.toContain("atom+xml");
  });

  it("writes a name of the data as text, never as tags", () => {
    const html = tete("fr", { ...MINISTERE, titre: "</title><script>x</script>", description: '"><script>y</script>' });
    expect(html).not.toContain("<script>");
  });
});

describe("the <head> of a page that found nothing", () => {
  it("has a title and no address, no robots rule of its own (Next.js writes « noindex »), no card, no language switch", () => {
    for (const langue of ["fr", "en"] as const) {
      const html = renderToStaticMarkup(createElement(PageIntrouvableVue, { langue, ouvert: true, global: false }));
      expect(html).toContain(`<title>${(langue === "fr" ? fr : en).notFound.title} · Sovermap</title>`);
      expect(liens(html, "canonical")).toEqual([]);
      expect(meta(html, "robots")).toEqual([]);
      expect(meta(html, "og:title")).toEqual([]);
      expect(html).not.toMatch(/<a [^>]*hrefLang=/);
    }
  });
});

describe("the text pages", () => {
  it("each have a title and a description of their own, in both languages", () => {
    for (const [langue, pages] of [
      ["fr", PAGES_DE_TEXTE],
      ["en", TEXTES_EN],
    ] as const) {
      const entetes = pages.map((p) => enTeteDeTexte(p, langue));
      expect(new Set(entetes.map((e) => e.titre)).size, langue).toBe(pages.length);
      expect(new Set(entetes.map((e) => e.description)).size, langue).toBe(pages.length);
      // Its address is the French one: components/entete/EnTete.tsx writes it in the page's language.
      for (const e of entetes) expect(e.adresse, langue).not.toMatch(/^\/en(\/|$)/);
    }
  });

  it("never name the publisher in their <head>, not even the legal notices, which name them in their text", () => {
    const nom = "Prénom Exemple";
    expect(JSON.stringify(mentionsLegalesAvec(nom))).toContain(nom);
    const html = tete("fr", enTeteDeTexte(mentionsLegalesAvec(nom), "fr"));
    expect(html).not.toContain(nom);
    expect(html).toBe(tete("fr", enTeteDeTexte(mentionsLegales, "fr")));
  });
});

describe("the document of every page", () => {
  it("says the site's name and its version once, a tag's name before its content, and the logo of its tab", () => {
    for (const langue of ["fr", "en"] as const) {
      const html = renderToStaticMarkup(
        createElement(
          Document,
          // The content is the element's child, as in a layout; createElement's types ask for it in the props too.
          { langue, polices: "police", version: "abc1234" } as Parameters<typeof Document>[0],
          "contenu",
        ),
      );
      expect(html).toMatch(new RegExp(`^<html lang="${langue}" class="police">`));
      expect(meta(html, "application-name")).toEqual(["Sovermap"]);
      expect(meta(html, "sovermap-version")).toEqual(["abc1234"]);
      expect(meta(html, "twitter:card")).toEqual(["summary_large_image"]);
      // Google Search reads the PNG; a browser takes the last one it can draw, the SVG.
      expect(liens(html, "icon")).toEqual([
        '<link rel="icon" href="/icon-96.png" sizes="96x96" type="image/png"/>',
        '<link rel="icon" href="/icon.svg" type="image/svg+xml"/>',
      ]);
      expect(liens(html, "apple-touch-icon")).toHaveLength(1);
    }
  });
});
