import type { ComponentPropsWithoutRef } from "react";

/**
 * A link to a page of the site: a plain link, which works before any script. One listener for the whole document
 * (components/design/Clics.tsx) turns its click into a navigation inside the app: a page of a thousand links hands the
 * browser a thousand links, not a thousand components. `defiler={false}`: the page keeps its scroll (two views of the
 * same page).
 */
export function Lien({
  defiler = true,
  ...attributs
}: ComponentPropsWithoutRef<"a"> & { href: string; defiler?: boolean }) {
  return <a {...attributs} {...(defiler ? {} : { "data-sans-defiler": "" })} />;
}
