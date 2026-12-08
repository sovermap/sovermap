// Who publishes Sovermap (brief of chantier 3, F.1; the owner's point 05, (2)(c)): a private individual, publishing as a
// non-professional, named on the legal notices only, from the server's environment; his address and telephone private
// (LCEN, article 1-1, II), his identity held by the host (C.11, done).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ecartsMentions, MENTIONS } from "../scripts/lib/mentions-controle";
import { CONTACT, HEBERGEUR } from "@/lib/editeur";
import { nomDeLEditeur } from "@/lib/editeur-nom";
import { mentionsLegales, mentionsLegalesAvec } from "@/lib/i18n/fr-textes";
import type { PageDeTexte, Segment } from "@/lib/textes";

/** The whole text of a page, its spaces made plain. */
const texteDe = (p: PageDeTexte): string => {
  const texte = (s: Segment) =>
    typeof s === "string"
      ? s
      : "valeur" in s
        ? s.valeur
        : "citation" in s
          ? s.citation
          : "donnee" in s
            ? s.donnee
            : s.lien;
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
  it("comes from EDITEUR_NOM only, when it reads as a first name and a name", () => {
    expect(nomDeLEditeur({ EDITEUR_NOM: NOM })).toBe(NOM);
    expect(nomDeLEditeur({ EDITEUR_NOM: `  ${NOM.replace(" ", "   ")}\n` })).toBe(NOM);
    expect(nomDeLEditeur({ EDITEUR_NOM: "Jean-Noël d’Été" })).toBe("Jean-Noël d’Été");
    expect(nomDeLEditeur({ EDITEUR_NOM: "J. Exemple" })).toBe("J. Exemple");
    expect(nomDeLEditeur({})).toBeNull();
    expect(nomDeLEditeur({ EDITEUR_NOM: "" })).toBeNull();
    // Anything else is no name: an address, a domain, digits, markup, one word, a second line, a sentence, too long.
    for (const faux of [
      "contact@sovermap.com",
      "exemple.com",
      "Nom 75017",
      "<b>Nom</b>",
      "Exemple",
      `${NOM}\nParis`,
      `${NOM}. Site certifié par l’État`,
      "Camille Marie Exemple Dupont Martin",
      `${"Nom".repeat(30)} Exemple`,
    ]) {
      expect(nomDeLEditeur({ EDITEUR_NOM: faux }), faux).toBeNull();
    }
  });

  it("is read by the legal notices' page alone", () => {
    const lecteurs = ["app", "components", "lib"].flatMap((dossier) =>
      readdirSync(dossier, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile() && /\.(?:ts|tsx)$/.test(f.name))
        .map((f) => join(f.parentPath, f.name).replace(/\\/g, "/"))
        .filter((f) => /\bfrom\s+["'][^"']*editeur-nom["']/.test(readFileSync(f, "utf8"))),
    );
    expect(lecteurs.sort()).toEqual(["app/(en)/en/mentions-legales/page.tsx", "app/(fr)/mentions-legales/page.tsx"]);
  });
});

describe("the legal notices, as probe:prod sees them behind an open door", () => {
  const avecNom = `<p>Éditeur et directeur de la publication&nbsp;: ${NOM}, particulier, à titre non professionnel.</p>`;
  const sansNom = "<p>Éditeur et directeur de la publication : un particulier, à titre non professionnel.</p>";

  it("are right when they name the publisher, and when indexing opens, with their header", () => {
    expect(ecartsMentions({ status: 200, texte: avecNom, robots: null }, false)).toEqual([]);
    expect(ecartsMentions({ status: 200, texte: avecNom, robots: "noindex, follow" }, true)).toEqual([]);
  });

  it("are wrong without the name, without the line, without their header, or with another status", () => {
    expect(ecartsMentions({ status: 200, texte: sansNom, robots: null }, false)).toHaveLength(1);
    expect(ecartsMentions({ status: 200, texte: "<p>Mentions</p>", robots: null }, false)).toHaveLength(1);
    expect(ecartsMentions({ status: 200, texte: avecNom, robots: null }, true)).toHaveLength(1);
    expect(ecartsMentions({ status: 404, texte: "", robots: null }, false)).toEqual(["/mentions-legales répond 404"]);
    // Never the name in what it says.
    expect(ecartsMentions({ status: 200, texte: avecNom, robots: "index" }, true).join(" ")).not.toContain(NOM);
  });

  it("are checked in English too, by the same rules (plan K)", () => {
    const anglaise = MENTIONS.find((m) => m.chemin === "/en/mentions-legales");
    if (anglaise === undefined) throw new Error("la page anglaise manque à MENTIONS");
    const avecNomEn = `<p>Publisher and director of the publication: ${NOM}, private individual, in a non-professional capacity.</p>`;
    const sansNomEn =
      "<p>Publisher and director of the publication: a private individual, in a non-professional capacity.</p>";
    expect(ecartsMentions({ status: 200, texte: avecNomEn, robots: "noindex, follow" }, true, anglaise)).toEqual([]);
    expect(ecartsMentions({ status: 200, texte: sansNomEn, robots: null }, false, anglaise)).toHaveLength(1);
    expect(ecartsMentions({ status: 404, texte: "", robots: null }, false, anglaise)).toEqual([
      "/en/mentions-legales répond 404",
    ]);
    expect(MENTIONS.map((m) => m.chemin)).toEqual(["/mentions-legales", "/en/mentions-legales"]);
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
    // Without a name, the page never lets one think a name is published (the fresh review of PR 16).
    expect(page).toContain("Son nom, son adresse et son numéro de téléphone ne sont pas publiés");
    expect(texteDe(mentionsLegalesAvec(NOM))).toContain("Son adresse et son numéro de téléphone ne sont pas publiés");
    // Its description and title, which the metadata use, never name anyone.
    expect(mentionsLegalesAvec(NOM).description).toBe(mentionsLegales.description);
    expect(mentionsLegalesAvec(NOM).titre).toBe(mentionsLegales.titre);
  });

  it("say that the publisher's identity is held by the host, which is the law's condition, and give the contact", () => {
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
    expect(mentionsLegales.datee).toBe(true);
    expect(mentionsLegales.horsIndex).toBe(true);
    expect(page).not.toMatch(/intelligence artificielle|relecture/);
  });
});
