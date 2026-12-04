// The logo drawn in the pages (components/coque/Logo.tsx): the same shapes as the files, decorative, of fixed size, in the
// colour of the text around it (never a raw colour: DESIGN.md §3).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Logo } from "@/components/coque/Logo";
import { formesDuLogo, LOGO_FIDELE, LOGO_PETIT, svgLogo } from "@/lib/design/logo";

const dessin = (svg: string) => /<path class="l" d="([^"]+)"/.exec(svg)?.[1];

describe("the logo of the pages", () => {
  it("draws the arc of the file icon.svg and of the faithful drawing, point for point", () => {
    expect(formesDuLogo(LOGO_PETIT).arc).toBe(dessin(svgLogo(LOGO_PETIT)));
    expect(formesDuLogo(LOGO_FIDELE).arc).toBe(dessin(svgLogo(LOGO_FIDELE)));
    expect(renderToStaticMarkup(createElement(Logo, { taille: 28 }))).toContain(`d="${formesDuLogo(LOGO_PETIT).arc}"`);
    expect(renderToStaticMarkup(createElement(Logo, { taille: 72, forme: "fidele" }))).toContain(
      `d="${formesDuLogo(LOGO_FIDELE).arc}"`,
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
