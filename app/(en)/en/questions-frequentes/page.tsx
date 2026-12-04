// /en/questions-frequentes, in English: a page of answers (chantier 4, G.2), its words in lib/i18n/en-textes.ts, shown by components/pages/Reponses.tsx.
import type { PropsRoute } from "@/components/pages/proprietes";
import { PageDeReponses } from "@/components/pages/Reponses";
import { questionsFrequentes as page } from "@/lib/i18n/en-textes";
import { metadonneesTexte } from "@/lib/referencement";

export const metadata = metadonneesTexte(page, "en");

export default function Page(props: PropsRoute) {
  return <PageDeReponses page={page} langue="en" {...props} />;
}
