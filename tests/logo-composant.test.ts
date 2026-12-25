// The logo drawn in the pages (components/coque/Logo.tsx): the same shapes as the files, decorative, of fixed size, in the
// colour of the text around it (never a raw colour: DESIGN.md §3).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Logo, MarqueDeTitre, TAILLE_DU_DESSIN_FIDELE } from "@/components/coque/Logo";
import { paysHorsUE } from "@/lib/donnees/pays";
import { en } from "@/lib/i18n/en";
import { fr } from "@/lib/i18n/fr";
import { formesDuLogo, LOGO_FIDELE, LOGO_PETIT, svgLogo } from "@/lib/design/logo";

const dessin = (svg: string) => /<path class="l" d="([^"]+)"/.exec(svg)?.[1];

describe("the logo of the pages", () => {
  it("draws the arc of the file icon.svg and of the faithful drawing, point for point", () => {
    expect(formesDuLogo(LOGO_PETIT).arc).toBe(dessin(svgLogo(LOGO_PETIT)));
    expect(formesDuLogo(LOGO_FIDELE).arc).toBe(dessin(svgLogo(LOGO_FIDELE)));
    expect(renderToStaticMarkup(createElement(Logo, { taille: 28 }))).toContain(`d="${formesDuLogo(LOGO_PETIT).arc}"`);
    expect(renderToStaticMarkup(createElement(Logo, { taille: 72 }))).toContain(`d="${formesDuLogo(LOGO_FIDELE).arc}"`);
  });

  it("takes the tab icon's drawing under 40 px and the faithful one from 40 px, unless told", () => {
    const arc = (taille: number, forme?: "petit" | "fidele") =>
      /<path[^>]* d="([^"]+)"/.exec(
        renderToStaticMarkup(createElement(Logo, forme === undefined ? { taille } : { taille, forme })),
      )?.[1];
    expect(TAILLE_DU_DESSIN_FIDELE).toBe(40);
    for (const taille of [16, 22, 26, 34, 39]) expect(arc(taille), `${taille}`).toBe(formesDuLogo(LOGO_PETIT).arc);
    for (const taille of [40, 56, 72]) expect(arc(taille), `${taille}`).toBe(formesDuLogo(LOGO_FIDELE).arc);
    expect(arc(72, "petit")).toBe(formesDuLogo(LOGO_PETIT).arc);
    expect(arc(22, "fidele")).toBe(formesDuLogo(LOGO_FIDELE).arc);
    // The landmark of a title is the tab icon's drawing at every width of the screen.
    expect(/<path[^>]* d="([^"]+)"/.exec(renderToStaticMarkup(createElement(MarqueDeTitre)))?.[1]).toBe(
      formesDuLogo(LOGO_PETIT).arc,
    );
  });

  it("is decorative, of fixed size, and takes the colour of the text around it", () => {
    const html = renderToStaticMarkup(createElement(Logo, { taille: 24, className: "ailleurs" }));
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('width="24" height="24"');
    expect(html).toContain('class="signe ailleurs"');
    expect(html).toContain("currentColor");
    expect(html).not.toMatch(/#[0-9A-Fa-f]{3,6}|rgb\(|<title|<image|href=/);
  });
});

describe("the logo beside a title, and its accent arc (DESIGN.md: the accent means « outside the European Union »)", () => {
  it("keeps every stroke in the text's colour, and marks the page that speaks of a thread outside the Union", () => {
    const neutre = renderToStaticMarkup(createElement(MarqueDeTitre));
    const horsUE = renderToStaticMarkup(createElement(MarqueDeTitre, { horsUE: true }));
    expect(neutre).not.toContain("data-fil");
    expect(horsUE).toContain('data-fil="hors-ue"');
    // The accent itself is the stylesheet's (var(--color-accent)), never written in the markup.
    expect(horsUE).not.toMatch(/accent|#[0-9A-Fa-f]{3,6}/);
    expect(horsUE).toContain('class="signe-arc"');
  });

  it("knows which countries are outside the Union, from the referential of countries", () => {
    expect(paysHorsUE("US")).toBe(true);
    expect(paysHorsUE("CH")).toBe(true);
    expect(paysHorsUE("FR")).toBe(false);
    expect(paysHorsUE("DE")).toBe(false);
    expect(paysHorsUE("ZZ")).toBe(false);
  });

  it("says the same words in both languages next to the accent arc", () => {
    expect(fr.coque.filHorsUE).toBe("Siège retenu hors de l’Union européenne");
    expect(en.coque.filHorsUE).toBe("Reference headquarters outside the European Union");
  });
});
