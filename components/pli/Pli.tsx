import type { ReactNode } from "react";
import { Deplier } from "./Deplier";
import { plier } from "./plier";
import { DemanderLesPolices } from "./polices";

/**
 * The content of a page, folded on its way to the browser (forme.ts). The HTML served is the same, tag for tag; the copies
 * that Next.js adds to it weigh a third of what they did, for every page and without a word about it in the pages.
 */
export async function Pli({ children }: { children: ReactNode }) {
  const forme = await plier(children);
  return (
    <>
      {forme.p === undefined ? null : <DemanderLesPolices polices={forme.p} />}
      <Deplier {...forme} />
    </>
  );
}
