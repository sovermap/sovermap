// Who publishes Sovermap (brief of chantier 3, F.1; the owner's point 05, (2)(c)): a private individual, publishing as a
// non-professional, named on the legal notices only, from the server's environment; his address and telephone private
// (LCEN, article 1-1, II), his identity held by the host (C.11, done).
import { describe, expect, it } from "vitest";
import { CONTACT, HEBERGEUR } from "@/lib/editeur";
import { nomDeLEditeur } from "@/lib/editeur-nom";
import { mentionsLegales, mentionsLegalesAvec } from "@/lib/i18n/fr-textes";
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

// A made-up name, never a real one (the publisher's own name is in no file of the repository).
const NOM = ["Camille", "Exemple"].join(" ");

describe("the publisher's name", () => {
  it("comes from EDITEUR_NOM only, when it reads as a name", () => {
    expect(nomDeLEditeur({ EDITEUR_NOM: NOM })).toBe(NOM);
    expect(nomDeLEditeur({ EDITEUR_NOM: `  ${NOM.replace(" ", "   ")}\n` })).toBe(NOM);
    expect(nomDeLEditeur({ EDITEUR_NOM: "Jean-Noël d’Été" })).toBe("Jean-Noël d’Été");
    expect(nomDeLEditeur({})).toBeNull();
    expect(nomDeLEditeur({ EDITEUR_NOM: "" })).toBeNull();
    // Anything else is no name: an address, digits, markup, a line of text too long.
    for (const faux of ["contact@sovermap.com", "Nom 75017", "<b>Nom</b>", "a", `${"Nom ".repeat(30)}Nom`]) {
      expect(nomDeLEditeur({ EDITEUR_NOM: faux })).toBeNull();
    }
  });
});

describe("the legal notices", () => {
  const page = texteDe(mentionsLegales);

  it("name the publisher and director of the publication, as the owner asked, and only with a name given", () => {
    expect(texteDe(mentionsLegalesAvec(NOM))).toContain(
      `Éditeur et directeur de la publication : ${NOM}, particulier, à titre non professionnel.`,
    );
    expect(page).toContain("Éditeur et directeur de la publication : un particulier, à titre non professionnel.");
    expect(page).not.toContain(NOM);
    // Its description and title, which the metadata use, never name anyone.
    expect(mentionsLegalesAvec(NOM).description).toBe(mentionsLegales.description);
    expect(mentionsLegalesAvec(NOM).titre).toBe(mentionsLegales.titre);
  });

  it("say that the publisher's identity is held by the host, which is the law's condition, and give the contact", () => {
    expect(page).toContain("Son adresse et son numéro de téléphone ne sont pas publiés");
    expect(page).toContain("ont été communiqués à l’hébergeur, Vercel");
    expect(page).toContain(CONTACT);
    expect(CONTACT).toBe("contact@sovermap.com");
    expect(page).not.toMatch(/anonym/);
  });

  it("name the host by its name and address, and the other services, Brevo included", () => {
    expect(page).toContain(`${HEBERGEUR.nom}, ${HEBERGEUR.adresse}`);
    for (const service of ["Cloudflare, Inc.", "GitHub, Inc.", "Brevo SAS"]) expect(page).toContain(service);
  });

  it("send the right of reply to the director of the publication or through the host, within three months", () => {
    expect(page).toContain("La demande s’adresse au directeur de la publication");
    expect(page).toContain("ou à l’hébergeur, qui la lui transmet sans délai");
    expect(page).toContain("dans les trois mois");
    expect(page).toContain("dans les trois jours de sa réception");
  });

  it("stay out of the indexes, and say nothing of the AI", () => {
    expect(mentionsLegales.horsIndex).toBe(true);
    expect(mentionsLegales.ia).toBe(false);
    expect(page).not.toMatch(/intelligence artificielle|relecture/);
  });
});
