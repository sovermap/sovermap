// The pages with a value that are prepared at build (chantier 7, B.1): every ministry and journal day the day's
// publication holds, and every country of the referential; their
// routes answer « not found » to any other value, with nothing computed (dynamicParams = false). The pages of the many
// domains, communes, groups and companies stay rendered on demand, then kept by the CDN until the next publication
// (lib/cache.ts). Behind a closed door, nothing is read, so nothing is prepared (lib/porte.ts).
import "server-only";
import { toutesLesPaires } from "@/lib/comparer-adresse";
import { indisponible } from "@/lib/donnees/indisponible";
import { joursPublies } from "@/lib/donnees/journal";
import { lecteur } from "@/lib/donnees/lecture";
import { listeMinisteres } from "@/lib/donnees/ministere-lecture";
import { SLUGS_PAYS } from "@/lib/donnees/pays";
import { sitePublic } from "@/lib/site";

export async function parametresMinisteres(): Promise<{ slug: string }[]> {
  if (!sitePublic()) return [];
  const liste = await listeMinisteres();
  if (liste === "indisponible") indisponible();
  return (liste ?? []).map((m) => ({ slug: m.slug }));
}

// Every country of the referential, with or without a domain: a country that serves none still has its page, never
// offered to the engines (components/pages/Pays.tsx).
export function parametresPays(): { slug: string }[] {
  return sitePublic() ? SLUGS_PAYS.map((slug) => ({ slug })) : [];
}

export async function parametresJournal(): Promise<{ date: string }[]> {
  if (!sitePublic()) return [];
  const etat = await lecteur.etat();
  if (etat.statut === "indisponible") indisponible();
  return etat.statut === "ok" ? joursPublies(etat.donnees).map((date) => ({ date })) : [];
}

// « Comparer deux ministères » (chantier 8, D.2): one page for the form with a ministry chosen, and one for each pair of the
// day's list, each pair once, its two addresses in alphabetical order (lib/comparer-adresse.ts). For the 24 ministries of
// the day, 24 and 276 pages in each language, and nothing computed when one is asked.
export async function parametresComparerA(): Promise<{ a: string }[]> {
  return (await parametresMinisteres()).map(({ slug }) => ({ a: slug }));
}

export async function parametresComparerPaires(): Promise<{ a: string; b: string }[]> {
  return toutesLesPaires((await parametresMinisteres()).map(({ slug }) => slug)).map(([a, b]) => ({ a, b }));
}
