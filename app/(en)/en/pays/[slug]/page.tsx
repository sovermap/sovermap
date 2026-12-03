// /en/pays/[slug], in English: the page itself is components/pages/Pays.tsx, which receives its language.
import { metadonneesPays, PagePays } from "@/components/pages/Pays";
import type { PropsRouteA } from "@/components/pages/proprietes";

export function generateMetadata(props: PropsRouteA<"slug">) {
  return metadonneesPays("en", props);
}

export default function Page(props: PropsRouteA<"slug">) {
  return <PagePays langue="en" {...props} />;
}
