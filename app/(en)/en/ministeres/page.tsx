// /en/ministeres, in English: the page itself is components/pages/Ministeres.tsx, which receives its language.
import { PageMinisteres } from "@/components/pages/Ministeres";
import type { PropsRoute } from "@/components/pages/proprietes";

export default function Page(props: PropsRoute) {
  return <PageMinisteres langue="en" {...props} />;
}
