"use client";

// The search of a commune (chantier 4, the map of the territories): a field, its state said aloud, its results,
// each a link to the commune's page. The index of the communes is loaded whole, once (by the map a moment after its first display, or by the search at its first use; never piecemeal, which
// would tell what is typed: the site's rule) and searched in the browser; typing sends nothing anywhere. The map may
// take the choice itself (`onChoisir`: centre the map on the commune's département) when it can show it; otherwise (the
// commune's département has no shape on the map) the link does what a link does, and Enter opens the commune's page.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { CARTE_TERRITOIRES } from "@/lib/i18n/navigateur-territoires";
import { memoriser } from "./etat-vue";
import {
  adresseDeCommune,
  chercherCommunes,
  type CommuneRecherche,
  type IndexCommunes,
  lireIndexCommunes,
} from "@/lib/territoires-recherche";

let promesse: Promise<IndexCommunes> | null = null;
/** The index of the communes: asked once for all the components of the page, again after a failure. */
export function chargerIndexCommunes(): Promise<IndexCommunes> {
  promesse ??= fetch("/territoires/communes.json")
    .then((r) => (r.ok ? (r.json() as Promise<unknown>) : Promise.reject(new Error(String(r.status)))))
    .then((v) => {
      const index = lireIndexCommunes(v);
      if (index === null) throw new Error("index");
      return index;
    })
    .catch((e: unknown) => {
      promesse = null;
      throw e;
    });
  return promesse;
}

type Props = {
  langue: Langue;
  /**
   * What a click on a result does instead of leading to the commune's page: true when the map took the choice (the page
   * stays), false when it cannot show that commune (the commune's page opens, as without a map).
   */
  onChoisir?: (c: CommuneRecherche) => boolean;
};

export function RechercheCommune({ langue, onChoisir }: Props) {
  const t = CARTE_TERRITOIRES[langue].commun;
  const { nombre } = formats(langue);
  const routeur = useRouter();
  const id = useId();
  const [saisie, setSaisie] = useState("");
  const [index, setIndex] = useState<IndexCommunes | null>(null);
  const [etat, setEtat] = useState<"repos" | "chargement" | "pret" | "erreur">("repos");
  const demande = useRef(false);
  const charger = () => {
    if (demande.current) return;
    demande.current = true;
    setEtat("chargement");
    chargerIndexCommunes()
      .then((i) => {
        setIndex(i);
        setEtat("pret");
      })
      .catch(() => {
        demande.current = false;
        setEtat("erreur");
      });
  };
  const resultats = index === null ? [] : chercherCommunes(index, saisie, 8);
  const tape = saisie.trim().length >= 2;
  const choisir = (c: CommuneRecherche) => {
    if (onChoisir?.(c) === true) return;
    memoriser();
    routeur.push(chemin(langue, adresseDeCommune(c)));
  };
  return (
    <div className="recherche recherche-commune" role="search">
      <label htmlFor={id}>{t.recherche.libelle}</label>
      <input
        id={id}
        type="search"
        value={saisie}
        placeholder={t.recherche.exemple}
        autoComplete="off"
        spellCheck={false}
        onFocus={charger}
        onChange={(e) => {
          setSaisie(e.target.value);
          charger();
        }}
        onKeyDown={(e) => {
          const premier = resultats[0];
          if (e.key === "Enter" && premier !== undefined) {
            e.preventDefault();
            choisir(premier);
          }
        }}
      />
      <p className="recherche-etat" aria-live="polite">
        {etat === "chargement" && tape
          ? t.recherche.chargement
          : etat === "erreur"
            ? t.recherche.erreur
            : tape && index !== null
              ? t.recherche.nombre(resultats.length)
              : null}
      </p>
      {resultats.length > 0 ? (
        <ul className="recherche-resultats">
          {resultats.map((c) => (
            <li key={c.code}>
              <Link
                href={chemin(langue, adresseDeCommune(c))}
                prefetch={false}
                onClick={(e) => {
                  if (onChoisir === undefined || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                  // Taken by the map: the page stays; else the link goes to the commune's page.
                  if (onChoisir(c)) e.preventDefault();
                }}
              >
                {c.nom}
              </Link>
              <span>{t.recherche.detail(c.depNom, t.domaines(c.n, nombre(c.n)))}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
