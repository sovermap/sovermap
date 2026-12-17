// /ministeres/comparer/[a], in French: the form with one ministry chosen. Prepared at build, one page a ministry of the day's list
// (lib/donnees/pre-rendu.ts); any other address: « not found ».
import { metadonneesComparer, PageComparer } from "@/components/pages/Comparer";
import { parametresComparerA } from "@/lib/donnees/pre-rendu";

export const dynamicParams = false;

export function generateStaticParams() {
  return parametresComparerA();
}

export async function generateMetadata({ params }: { params: Promise<{ a: string }> }) {
  return metadonneesComparer("fr", await params);
}

export default async function Page({ params }: { params: Promise<{ a: string }> }) {
  return <PageComparer langue="fr" {...await params} />;
}
