// /ministeres/comparer/[a]/[b], in French: two ministries side by side. Prepared at build, one page a pair of the day's list, each
// pair once, its two addresses in alphabetical order (lib/comparer-adresse.ts); any other address: « not found ».
import { metadonneesComparer, PageComparer } from "@/components/pages/Comparer";
import { parametresComparerPaires } from "@/lib/donnees/pre-rendu";

export const dynamicParams = false;

export function generateStaticParams() {
  return parametresComparerPaires();
}

export async function generateMetadata({ params }: { params: Promise<{ a: string; b: string }> }) {
  return metadonneesComparer("fr", await params);
}

export default async function Page({ params }: { params: Promise<{ a: string; b: string }> }) {
  return <PageComparer langue="fr" {...await params} />;
}
