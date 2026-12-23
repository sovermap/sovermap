import type { Langue } from "@/lib/i18n/langue";
import { sitePublic } from "@/lib/site";
import { PageIntrouvableVue } from "./CoqueVue";

/**
 * The 404 page: the not-found page of each language's pages, and the global one (an unknown address, and the target of
 * the closed door, lib/porte.ts), in French with, behind an open door only, the same words in English after them
 * (`global`): until the launch, the English pages do not answer either. Without the freshness line: it stays static, so
 * that a robot's wrong address costs no function invocation.
 */
export function PageIntrouvable({ langue, global = false }: { langue: Langue; global?: boolean }) {
  const ouvert = sitePublic();
  return <PageIntrouvableVue langue={langue} ouvert={ouvert} {...(global && ouvert ? { global } : {})} />;
}
