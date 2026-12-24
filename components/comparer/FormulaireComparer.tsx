"use client";

import { useRouter } from "next/navigation";
import { type SubmitEvent, type SyntheticEvent, useCallback } from "react";
import { adresseAller, adresseComparer } from "@/lib/comparer-adresse";
import type { Langue } from "@/lib/i18n/langue";

type Option = { slug: string; nom: string };
type Textes = { premier: string; second: string; bouton: string; choixVide: string };

/**
 * The form of « Comparer deux ministères »: two closed lists of the day's ministries, no free input.
 * With JavaScript, « Comparer » goes straight to the page of the pair, which is prepared at build (the two addresses in
 * the order of their page), and the page of a pair is asked ahead as soon as both are chosen: the click shows it at once.
 * Without JavaScript the form is sent to the address that sends the pair to its page (app/…/comparer/aller). The page
 * gives the form a new `key` for each pair, so that the lists always show what the page shows.
 */
export function FormulaireComparer({
  langue,
  options,
  a,
  b,
  textes,
  langueDesNoms,
}: {
  langue: Langue;
  options: readonly Option[];
  a?: string | undefined;
  b?: string | undefined;
  textes: Textes;
  /** « fr » when the page is not in French: the ministries' official names stay in French (F.15). */
  langueDesNoms?: "fr" | undefined;
}) {
  const routeur = useRouter();
  const choix = useCallback((formulaire: HTMLFormElement) => {
    const donnees = new FormData(formulaire);
    const x = donnees.get("a");
    const y = donnees.get("b");
    return {
      x: typeof x === "string" && x !== "" ? x : undefined,
      y: typeof y === "string" && y !== "" ? y : undefined,
    };
  }, []);

  /** The page of what is chosen: a pair, a ministry alone (the same ministry twice), or the form. */
  const adresse = useCallback(
    (x: string | undefined, y: string | undefined) =>
      x === undefined || y === undefined || x === y ? adresseComparer(langue, x ?? y) : adresseComparer(langue, x, y),
    [langue],
  );

  function demander(e: SubmitEvent<HTMLFormElement>) {
    const { x, y } = choix(e.currentTarget);
    if (x === undefined || y === undefined) return;
    e.preventDefault();
    routeur.push(adresse(x, y));
  }

  function annoncer(e: SyntheticEvent<HTMLFormElement>) {
    const { x, y } = choix(e.currentTarget);
    if (x !== undefined && y !== undefined && x !== y) routeur.prefetch(adresse(x, y));
  }

  const liste = (nom: "a" | "b", valeur: string | undefined, libelle: string) => (
    <p>
      <label htmlFor={`comparer-${nom}`}>{libelle}</label>{" "}
      {/* Both are needed (RGAA 11.10): the browser says so before sending, and the page's instruction says it in words. */}
      <span className="comparer-choix">
        <select id={`comparer-${nom}`} name={nom} required defaultValue={valeur ?? ""}>
          <option value="" disabled>
            {textes.choixVide}
          </option>
          {options.map((o) => (
            <option key={o.slug} value={o.slug} lang={langueDesNoms}>
              {o.nom}
            </option>
          ))}
        </select>
      </span>
    </p>
  );

  return (
    <form
      className="releve comparer"
      method="get"
      action={adresseAller(langue)}
      onSubmit={demander}
      onChange={annoncer}
    >
      {liste("a", a, textes.premier)}
      {liste("b", b, textes.second)}
      <p>
        <button type="submit" className="bouton">
          {textes.bouton}
        </button>
      </p>
    </form>
  );
}
