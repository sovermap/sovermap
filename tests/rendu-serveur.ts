// Renders to HTML what a page of the server returns. React's own server renderer runs an async component wherever it
// stands; the static renderer of react-dom, which the tests use, refuses one: the async components among the elements that
// the page returns are run here first, and those of the head of the page. A helper, not a test file.
import { cloneElement, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TetePage } from "@/components/coque/TetePage";

async function resolu(noeud: ReactNode): Promise<ReactNode> {
  if (Array.isArray(noeud)) return Promise.all(noeud.map(resolu));
  if (!isValidElement<{ children?: ReactNode }>(noeud)) return noeud;
  const { type, props } = noeud;
  if (typeof type === "function" && type.constructor.name === "AsyncFunction") {
    return resolu(await (type as unknown as (p: unknown) => Promise<ReactNode>)(props));
  }
  if (type === TetePage) return resolu(TetePage(props as Parameters<typeof TetePage>[0]));
  if (props.children === undefined) return noeud;
  // Several children stay separate arguments, as JSX writes them: a list would ask each one for a key.
  const enfants = await resolu(props.children);
  return Array.isArray(enfants) ? cloneElement(noeud, undefined, ...enfants) : cloneElement(noeud, undefined, enfants);
}

/** The sentences of a page as they are read: without the marks that keep a name whole (components/texte/Texte.tsx). */
export const sansAttaches = (html: string): string =>
  html.replaceAll("<wbr/>", "").replaceAll(/<span class="nb(?:-long)?">([^<]*)<\/span>/g, "$1");

export const rendreServeur = async (page: unknown): Promise<string> =>
  renderToStaticMarkup(await resolu(page as ReactNode));
