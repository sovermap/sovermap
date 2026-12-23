import type { MetadataRoute } from "next";
import { lireIndexDomaines } from "@/lib/donnees/domaines";
import { lecteur } from "@/lib/donnees/lecture";
import {
  CHEMINS_FERMES_A_TOUS,
  CHEMINS_SANS_ENTRAINEMENT,
  POLITIQUE_ROBOTS,
  radiographiesPermises,
} from "@/lib/robots-ia";
import { indexingOpen, origineConfiguree } from "@/lib/site";
import { SUFFIXE_PREPARE } from "@/lib/vues";

// Prepared at build from the day's publication, like the sitemaps.
export const dynamic = "force-static";

/** The State's domains of the day that do not end in « .gouv.fr »; null when the day's publication has no index of them. */
async function autresSitesDeLEtat(): Promise<string[] | null> {
  const lu = await lecteur.fichier("index/domaines.json");
  const domaines = lu.statut === "ok" ? lireIndexDomaines(lu.donnees) : null;
  return domaines?.filter((d) => d.etat && !d.domaine.endsWith(SUFFIXE_PREPARE)).map((d) => d.domaine) ?? null;
}

// Closed to every robot until the launch (SITE_INDEXING=open). Once open: the robots that gather pages read what an index
// may hold, and not the tens of thousands of other pages; those that read one page for a person read them all; the
// training robots keep out of every radiography (lib/robots-ia.ts says why, family by family). A robot reads the group
// that names it, and only that one (RFC 9309, § 2.2.1); in a group, the longest rule wins (§ 2.2.2). The file
// is written at build, where an index that cannot be read stops the build (lib/donnees/lecture.ts): what is left is a
// publication that has no index, or one of another form. The State's radiographies cannot then be told from the others:
// none is closed to the robots that may read some of them, and probe:prod says it. The sitemap is announced by its
// absolute address, as the protocol requires; without the site's address, the line is left out.
export default async function robots(): Promise<MetadataRoute.Robots> {
  if (!indexingOpen()) return { rules: { userAgent: "*", disallow: "/" } };
  const autres = await autresSitesDeLEtat();
  const regles = (chemins: readonly string[], etat: boolean) => {
    if (!etat) return { disallow: [...chemins] };
    if (autres === null) return { disallow: chemins.filter((c) => !CHEMINS_SANS_ENTRAINEMENT.includes(c)) };
    return { allow: radiographiesPermises(autres), disallow: [...chemins] };
  };
  const tous = regles(CHEMINS_FERMES_A_TOUS, true);
  const rules: MetadataRoute.Robots["rules"] = [
    ...POLITIQUE_ROBOTS.map((p) => ({ userAgent: [...p.jetons], ...regles(p.chemins, p.etat === true) })),
    { userAgent: "*", ...tous, allow: ["/", ...(tous.allow ?? [])] },
  ];
  const origine = origineConfiguree();
  return origine ? { rules, sitemap: `${origine}/sitemap.xml` } : { rules };
}
