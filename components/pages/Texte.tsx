import { notFound } from "next/navigation";
import { PageTexte } from "@/components/texte/PageTexte";
import type { Langue } from "@/lib/i18n/langue";
import { sitePublic } from "@/lib/site";
import type { PageDeTexte } from "@/lib/textes";
import type { PropsRoute } from "./proprietes";

type PropsTexte = PropsRoute & { page: PageDeTexte; langue: Langue };

// A text page (part E; its words in lib/i18n/fr-textes.ts and lib/i18n/en-textes.ts): no data read. Behind a closed
// door, « not found », like every page but the waiting one (lib/porte.ts).
export async function PageDeTexteSimple({ page, langue }: PropsTexte) {
  if (!sitePublic()) notFound();
  return <PageTexte page={page} langue={langue} />;
}
