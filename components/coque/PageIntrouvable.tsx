import Link from "next/link";
import { Coque } from "@/components/coque/Coque";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { en } from "@/lib/i18n/en";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { sitePublic } from "@/lib/site";
import { Logo } from "./Logo";

/**
 * The 404 page: the not-found page of each language's pages, and the global one (an unknown address, and the target of
 * the closed door, lib/porte.ts), in French with, behind an open door only, the same words in English after them
 * (`global`): until the launch, the English pages do not answer either. Without the freshness line: it stays static, so
 * that a robot's wrong address costs no function invocation (the review of PR 22).
 */
export function PageIntrouvable({ langue, global = false }: { langue: Langue; global?: boolean }) {
  const t = dictionnaire(langue).notFound;
  return (
    <Coque langue={langue} fraicheur={false}>
      <Logo taille={72} forme="fidele" className="signe-introuvable" />
      <p className="etiquette-capitales valeur">{t.code}</p>
      <h1 className="titre-page">{t.title}</h1>
      <p className="chapo">{t.lead}</p>
      <p>
        <Link href={chemin(langue, "/")} prefetch={false}>
          {t.back}
        </Link>
      </p>
      {global && sitePublic() ? (
        <div lang="en" className="releve">
          <p className="chapo">
            <strong>{en.notFound.title}.</strong> {en.notFound.lead}
          </p>
          <p>
            <a href={chemin("en", "/")} hrefLang="en">
              {en.notFound.back}
            </a>
          </p>
        </div>
      ) : null}
    </Coque>
  );
}
