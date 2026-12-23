// /qualite, in French: the page itself is components/pages/Qualite.tsx, which receives its language.
import { PageQualite } from "@/components/pages/Qualite";
import type { PropsRoute } from "@/components/pages/proprietes";

export default function Page(props: PropsRoute) {
  return <PageQualite langue="fr" {...props} />;
}
