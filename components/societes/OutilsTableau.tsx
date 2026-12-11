"use client";

import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { messageFiltre, reafficher, visibles } from "@/lib/filtre-liste";
import type { Langue } from "@/lib/i18n/langue";
import { NAVIGATEUR } from "@/lib/i18n/navigateur";

/** True once the page runs in the browser: the server's render, and a browser without JavaScript, see false. */
const abonner = () => () => undefined;
const enNavigateur = () => true;
const surLeServeur = () => false;

/** The rows of a table's body, as the page holds them now. */
const lignesDe = (corps: string) => Array.from(document.getElementById(corps)?.children ?? []) as HTMLElement[];
/** What a reader sees of a row: the words said only to the screen readers (class « cache ») are not searched. */
const texteVu = (ligne: HTMLElement) => {
  const copie = ligne.cloneNode(true) as HTMLElement;
  copie.querySelectorAll(".cache").forEach((e) => e.remove());
  return copie.textContent ?? "";
};

/** A way to sort the rows: the name of the attribute `data-…` that holds each row's value, and how to read it. */
export type Tri = { cle: string; libelle: string; sens: "croissant" | "decroissant"; numerique: boolean };

/**
 * The tools of a long table (chantier 6, F.5 and F.6): a field that narrows its rows, and buttons that sort them. They act on
 * the rows the server wrote (`corps` is the id of the table's body): rows that do not contain what is typed are hidden, and
 * the sort moves the rows themselves, so that the page is whole at once and nothing is drawn after the fact. The first
 * sort is the order the server wrote. Without JavaScript the table stays as written and the tools say so, keeping their place.
 */
export function OutilsTableau({ corps, tris, langue }: { corps: string; tris: readonly Tri[]; langue: Langue }) {
  const t = NAVIGATEUR[langue].outilsTableau;
  const id = useId();
  const pret = useSyncExternalStore(abonner, enNavigateur, surLeServeur);
  const [actif, setActif] = useState(tris[0]?.cle ?? "");
  const [etat, setEtat] = useState({ texte: "", affiches: 0, total: 0 });
  // The rows are shown again if the tools leave the page.
  useEffect(
    () => () => {
      reafficher(lignesDe(corps));
    },
    [corps],
  );
  function filtrer(valeur: string) {
    const elements = lignesDe(corps);
    const gardes = visibles(elements.map(texteVu), valeur);
    elements.forEach((e, i) => {
      e.hidden = gardes[i] === false;
    });
    setEtat({ texte: valeur, affiches: gardes.filter(Boolean).length, total: elements.length });
  }
  function trier(tri: Tri) {
    const parent = document.getElementById(corps);
    if (!parent) return;
    const langueDeTri = langue === "fr" ? "fr" : "en";
    const lues = lignesDe(corps).map((e) => ({ e, v: e.dataset[tri.cle] ?? "" }));
    lues.sort((a, b) => {
      const ordre = tri.numerique
        ? Number(a.v) - Number(b.v)
        : a.v.localeCompare(b.v, langueDeTri, { sensitivity: "base", numeric: true });
      return tri.sens === "decroissant" ? -ordre : ordre;
    });
    for (const { e } of lues) parent.appendChild(e);
    setActif(tri.cle);
  }
  return (
    <div className="outils-tableau">
      <div className="filtre-liste">
        <label htmlFor={id}>{t.libelle}</label>
        <input
          id={id}
          type="search"
          value={etat.texte}
          onChange={(e) => filtrer(e.target.value)}
          disabled={!pret}
          autoComplete="off"
          spellCheck={false}
          aria-describedby={`${id}-aide`}
        />
        <p id={`${id}-aide`} className="releve-note">
          {t.aide}
        </p>
        <p role="status" className="releve-note">
          {messageFiltre(t, etat.texte, etat.affiches, etat.total)}
        </p>
        <noscript>
          <p className="releve-note">{t.sansScript}</p>
        </noscript>
      </div>
      <div className="tris" role="group" aria-label={t.trier}>
        <span>{t.trier}</span>
        {tris.map((tri) => (
          <button
            key={tri.cle}
            type="button"
            className="bouton"
            aria-pressed={actif === tri.cle}
            disabled={!pret}
            onClick={() => trier(tri)}
          >
            {tri.libelle}
          </button>
        ))}
      </div>
    </div>
  );
}
