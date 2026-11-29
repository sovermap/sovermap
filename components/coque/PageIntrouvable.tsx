import Link from "next/link";
import { Coque } from "@/components/coque/Coque";
import { fr } from "@/lib/i18n/fr";

/**
 * The 404 page (the not-found page of the French pages, and the global one: an unknown address, and the target of the
 * closed door, lib/porte.ts). Without the freshness line: it stays static, so that a robot's wrong address costs no
 * function invocation (the review of PR 22).
 */
export function PageIntrouvable() {
  return (
    <Coque fraicheur={false}>
      <p className="etiquette-capitales valeur">{fr.notFound.code}</p>
      <h1 className="titre-page">{fr.notFound.title}</h1>
      <p className="chapo">{fr.notFound.lead}</p>
      <p>
        <Link href="/" prefetch={false}>
          {fr.notFound.back}
        </Link>
      </p>
    </Coque>
  );
}
