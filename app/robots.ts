import type { MetadataRoute } from "next";
import { CHEMINS_INTERNES, POLITIQUE_ROBOTS } from "@/lib/robots-ia";
import { indexingOpen, origineConfiguree } from "@/lib/site";

// Closed to every robot until the launch (SITE_INDEXING=open). Once open (C3-2): the robots
// that train AI models keep out of the radiographies (lib/robots-ia.ts), every other robot may read everything but the
// internal addresses that redirect to a public one (« /vues », « /preparees »: a longer rule wins over « Allow: / », RFC 9309,
// § 2.2.2), and the sitemap is announced by its absolute address, as the protocol requires; without the site's address, the
// line is left out. A robot reads the group that names it, and only that one (RFC 9309, § 2.2.1).
export default function robots(): MetadataRoute.Robots {
  if (!indexingOpen()) return { rules: { userAgent: "*", disallow: "/" } };
  const rules: MetadataRoute.Robots["rules"] = [
    // The training robots: out of the radiographies and of the legal notices; the assistants' robots: out of the legal
    // notices only (G.4); any other robot: everywhere.
    ...POLITIQUE_ROBOTS.map((p) => ({ userAgent: [...p.jetons], disallow: [...p.chemins] })),
    { userAgent: "*", allow: "/", disallow: [...CHEMINS_INTERNES] },
  ];
  const origine = origineConfiguree();
  return origine ? { rules, sitemap: `${origine}/sitemap.xml` } : { rules };
}
