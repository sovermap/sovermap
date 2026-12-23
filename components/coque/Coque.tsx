import type { ReactNode } from "react";
import { Pli } from "@/components/pli/Pli";
import { autreLangue, chemin, type Langue } from "@/lib/i18n/langue";
import { sitePublic } from "@/lib/site";
import { CoqueVue } from "./CoqueVue";
import { Fraicheur } from "./Fraicheur";

/**
 * The shell of every page (CoqueVue.tsx) and its content, folded (components/pli). The navigation of the site (Explorer,
 * Comprendre, Données, then « FR · EN ») joins the header behind an open door: until the launch, production shows only the
 * waiting page. The switch leads to the same page in the other language (`traduction`, its French address), or to the
 * other language's home page when the page has none (null); the waiting page has no switch (undefined).
 */
export function Coque({
  children,
  langue,
  traduction,
  large = false,
}: {
  children: ReactNode;
  langue: Langue;
  traduction?: string | null;
  large?: boolean;
}) {
  const ouvert = sitePublic();
  return (
    <CoqueVue
      langue={langue}
      ouvert={ouvert}
      {...(traduction === undefined ? {} : { vers: chemin(autreLangue(langue), traduction ?? "/") })}
      {...(large ? { large } : {})}
    >
      <Pli>
        {ouvert ? <Fraicheur langue={langue} /> : null}
        {children}
      </Pli>
    </CoqueVue>
  );
}
