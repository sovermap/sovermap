// /en/qualite, in English: the page itself is components/pages/Qualite.tsx, which receives its language.
import { metadonneesQualite, PageQualite } from "@/components/pages/Qualite";
import type { PropsRoute } from "@/components/pages/proprietes";

export const metadata = metadonneesQualite("en");

export default function Page(props: PropsRoute) {
  return <PageQualite langue="en" {...props} />;
}
