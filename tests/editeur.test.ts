// Who publishes Sovermap (brief of chantier 3, F.1): a private individual who stays anonymous (LCEN, article 1-1, II).
import { describe, expect, it } from "vitest";
import { CONTACT, HEBERGEUR } from "@/lib/editeur";
import { mentionsLegales } from "@/lib/i18n/fr-textes";
import type { PageDeTexte, Segment } from "@/lib/textes";

/** The whole text of a page, its spaces made plain. */
const texteDe = (p: PageDeTexte): string => {
  const texte = (s: Segment) =>
    typeof s === "string" ? s : "valeur" in s ? s.valeur : "citation" in s ? s.citation : s.lien;
  const blocs = p.sections.flatMap((section) =>
    section.blocs.flatMap((b) =>
      "paragraphe" in b ? [b.paragraphe.map(texte).join("")] : b.liste.map((l) => l.map(texte).join("")),
    ),
  );
  return [p.titre, p.chapo, ...blocs].join(" ").replace(/\s/g, " ");
};

describe("the legal notices", () => {
  const page = texteDe(mentionsLegales);

  it("name an anonymous publisher, the law's condition, and the site's contact", () => {
    expect(page).toContain("par un particulier, qui a choisi de rester anonyme");
    // The law's condition is said; that it is met is said only once the publisher has sent his identity (C.11).
    expect(page).toContain("avoir donné à son hébergeur ses nom, prénoms, domicile et numéro de téléphone");
    // Any wording that says it is done, not only « ont été communiqués » (the review of PR 6): none until C.11.
    expect(page).not.toMatch(
      /(ont été|a été|sont) (communiqu|transmis|donné|remis)|a (communiqué|transmis|donné) (son|ses)/,
    );
    expect(page).toContain(CONTACT);
    expect(CONTACT).toBe("contact@sovermap.com");
  });

  it("name the host by its name and address, and the other services", () => {
    expect(page).toContain(`${HEBERGEUR.nom}, ${HEBERGEUR.adresse}`);
    for (const service of ["Cloudflare, Inc.", "GitHub, Inc."]) expect(page).toContain(service);
    // No service that sends e-mail is named while none is used (point 05, option A: Brevo's code would tie two domains).
    expect(page).not.toContain("Brevo");
  });

  it("send the right of reply through the host, within three months, published within three days", () => {
    expect(page).toContain("la demande s’adresse à l’hébergeur, qui la transmet sans délai à l’éditeur");
    expect(page).toContain("dans les trois mois");
    expect(page).toContain("dans les trois jours de sa réception");
  });

  it("say that the texts were written with an AI's help, without the publisher's reading", () => {
    expect(page).toContain("sans relecture de l’éditeur");
  });
});
