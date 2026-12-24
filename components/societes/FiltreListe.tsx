"use client";

import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { messageFiltre, reafficher, visibles } from "@/lib/filtre-liste";
import type { Langue } from "@/lib/i18n/langue";
import { LISTES } from "@/lib/i18n/navigateur-listes";

/** True once the page runs in the browser: the server's render, and a browser without JavaScript, see false. */
const abonner = () => () => undefined;
const enNavigateur = () => true;
const surLeServeur = () => false;

/**
 * A field that narrows the domains shown on this page of a long list (F.5): each item that does not contain what is
 * typed is hidden, in the browser, nothing is sent anywhere, and a status line says how many are shown (WCAG 4.1.3).
 * Without JavaScript the list is whole, as the server wrote it, and the field stays disabled and says why (it keeps its
 * place: nothing moves when the page wakes up). `liste` is the id of the list; the page gives the field a new `key`
 * when the list changes (a view, a page), so that what was typed never stays above another list.
 */
export function FiltreListe({ liste, langue }: { liste: string; langue: Langue }) {
  const t = LISTES[langue].filtreListe;
  const id = useId();
  const pret = useSyncExternalStore(abonner, enNavigateur, surLeServeur);
  const [etat, setEtat] = useState({ texte: "", affiches: 0, total: 0 });
  // The items are hidden on the server-rendered elements themselves: when the list changes (a view, a page) React may keep
  // an item that both lists hold, and would never clear an attribute it did not set.
  useEffect(
    () => () => {
      reafficher(Array.from(document.getElementById(liste)?.children ?? []) as HTMLElement[]);
    },
    [liste],
  );
  function filtrer(valeur: string) {
    const elements = Array.from(document.getElementById(liste)?.children ?? []) as HTMLElement[];
    const gardes = visibles(
      elements.map((e) => e.textContent ?? ""),
      valeur,
    );
    elements.forEach((e, i) => {
      e.hidden = gardes[i] === false;
    });
    setEtat({ texte: valeur, affiches: gardes.filter(Boolean).length, total: elements.length });
  }
  return (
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
      <div className="filtre-aide">
        <p id={`${id}-aide`} className="releve-note" data-tu={etat.texte.trim() === "" ? undefined : "oui"}>
          {t.aide}
        </p>
        <p role="status" className="releve-note">
          {messageFiltre(t, etat.texte, etat.affiches, etat.total)}
        </p>
      </div>
      <noscript>
        <p className="releve-note">{t.sansScript}</p>
      </noscript>
    </div>
  );
}
