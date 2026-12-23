"use client";

import { type ComponentType, createElement, Fragment, type ReactNode, use } from "react";
import { COMMUNS } from "./communs";
import type { Attributs, Forme, Noeud } from "./forme";
import { policesAttendues } from "./polices";
import { REGISTRE } from "./registre";

const estAttributs = (v: unknown): v is Attributs => typeof v === "object" && v !== null && !Array.isArray(v);

/** Writes a folded page back (forme.ts): the same tags, the same texts, in the server's HTML and in the browser. */
export function Deplier({ g, n, t = [], p }: Forme) {
  const attendues = p === undefined ? null : policesAttendues(p);
  if (attendues !== null) use(attendues);
  const ouvrir = (noeud: Noeud): ReactNode => {
    if (typeof noeud === "string") return noeud;
    if (typeof noeud === "number") return t[noeud];
    const [rang, ...suite] = noeud;
    const [balise, communs] = COMMUNS[rang] ?? g[rang - COMMUNS.length] ?? ["span"];
    const propres = estAttributs(suite[0]) ? (suite.shift() as Attributs) : undefined;
    const entree = REGISTRE[balise];
    const attributs = { ...communs, ...propres };
    if (entree?.valeurs !== undefined) {
      const valeurs = Object.fromEntries(entree.valeurs.map((nom, i) => [nom, suite[i]]));
      return createElement(entree.composant as ComponentType<Attributs>, { ...attributs, ...valeurs });
    }
    return createElement(
      (entree?.composant as ComponentType<Attributs> | undefined) ?? balise,
      attributs,
      ...(suite as Noeud[]).map(ouvrir),
    );
  };
  return createElement(Fragment, null, ...n.map(ouvrir));
}
