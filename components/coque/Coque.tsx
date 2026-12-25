import type { ReactNode } from "react";
import { Pli } from "@/components/pli/Pli";
import type { EnTeteDePage } from "@/lib/entete";
import type { Langue } from "@/lib/i18n/langue";
import { enTeteEcrit } from "@/lib/referencement";
import { sitePublic } from "@/lib/site";
import { CoqueVue } from "./CoqueVue";
import { Fraicheur } from "./Fraicheur";

/** The page that draws its own opening: the date of the data stands above it. Every other page has it in its head (TetePage.tsx). */
const ACCUEIL = "/";

/**
 * The shell of every page (CoqueVue.tsx) and its content, folded (components/pli). The navigation of the site (Explorer,
 * Comprendre, Données, then « FR · EN ») joins the header behind an open door: until the launch, production shows only the
 * waiting page. `entete` is what the page says of itself in its <head> (lib/entete.ts). The switch leads to the same page
 * in the other language, or to that language's home page when the page has none; `traduction` is the French address it leads
 * to when it is not the page's canonical one (a view of the page), or when the page names no other version to the engines
 * and yet has one (`seule`: a Radiographie, a région).
 */
export function Coque({
  children,
  langue,
  entete,
  traduction,
  large = false,
}: {
  children: ReactNode;
  langue: Langue;
  entete: EnTeteDePage;
  traduction?: string;
  large?: boolean;
}) {
  const ouvert = sitePublic();
  return (
    <CoqueVue
      langue={langue}
      ouvert={ouvert}
      entete={enTeteEcrit(entete)}
      {...(traduction === undefined || (traduction === entete.adresse && entete.seule !== true) ? {} : { traduction })}
      {...(large ? { large } : {})}
    >
      <Pli>
        {ouvert && entete.adresse === ACCUEIL ? <Fraicheur langue={langue} /> : null}
        {children}
      </Pli>
    </CoqueVue>
  );
}
