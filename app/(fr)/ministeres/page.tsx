// /ministeres, in French: the page itself is components/pages/Ministeres.tsx, which receives its language.
import { metadonneesMinisteres, PageMinisteres } from "@/components/pages/Ministeres";
import type { PropsRoute } from "@/components/pages/proprietes";

export const metadata = metadonneesMinisteres("fr");

export default function Page(props: PropsRoute) {
  return <PageMinisteres langue="fr" {...props} />;
}
