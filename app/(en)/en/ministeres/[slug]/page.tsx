// /en/ministeres/[slug], in English: the page itself is components/pages/Ministere.tsx, which receives its language.
import { metadonneesMinistere, PageMinistere } from "@/components/pages/Ministere";
import type { PropsRouteA } from "@/components/pages/proprietes";

export function generateMetadata(props: PropsRouteA<"slug">) {
  return metadonneesMinistere("en", props);
}

export default function Page(props: PropsRouteA<"slug">) {
  return <PageMinistere langue="en" {...props} />;
}
