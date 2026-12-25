import type { CSSProperties } from "react";
import { Lien } from "@/components/texte/Lien";
import { Texte } from "@/components/texte/Texte";
import { Valeur } from "@/components/texte/Valeur";
import type { EtapeDuFil, Fil } from "@/lib/donnees/fil";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import type { Langue } from "@/lib/i18n/langue";

const oui = (vrai: boolean) => (vrai ? "oui" : undefined);
/** A step that is not confirmed is drawn hollow, and the thread that leads to it in dashes. */
const enTirets = (e: EtapeDuFil) => e.niveau !== null && e.niveau.valeur !== "confirmé";

/** Where a step stands on a computer, and what its drawing needs to know of the others. */
type Place = {
  /** Its column, and how many columns the thread crosses to the step after it. */
  rang: number;
  saut: number;
  /** Its line holds a gate: every name of the line stands under the gate's word. */
  porte: boolean;
  /** With several branches: its line, its part in the division, and whether another branch follows. */
  ligne?: number;
  tete?: "premiere" | "milieu" | "derniere" | undefined;
  bus?: boolean;
};

/** One step: its word, its point on the thread, its name, what specifies it and its level. */
function Etape({
  e,
  suite,
  avant,
  seuil,
  place,
  mots,
}: {
  e: EtapeDuFil;
  /** The step that the thread goes on to; undefined at its end. */
  suite: EtapeDuFil | undefined;
  /** The thread that comes here is outside the Union already. */
  avant: boolean;
  /** The gate stands on the way to the next step. */
  seuil: boolean;
  place: Place;
  mots: { niveau: string; horsUE: string };
}) {
  const nom = e.brut ? <Valeur texte={e.nom} /> : <Texte texte={e.nom} />;
  const style = { "--rang": place.rang, "--ligne": place.ligne, "--saut": place.saut } as CSSProperties;
  return (
    <li
      className={e.fin ? "chaine-etape chaine-fin" : "chaine-etape"}
      data-trait={e.trait === "arrive" ? undefined : e.trait}
      data-tirets={oui(enTirets(e))}
      data-dehors={oui(e.dehors)}
      data-apres={oui(avant || e.dehors)}
      data-porte={oui(e.porte)}
      data-seuil={oui(seuil)}
      data-ligne-porte={oui(place.porte)}
      data-tete={place.tete}
      data-bus={oui(place.bus === true)}
      data-suite={
        suite === undefined || suite.trait === "absent"
          ? "fin"
          : suite.trait === "arrete"
            ? "arrete"
            : enTirets(suite)
              ? "tirets"
              : undefined
      }
      style={style}
    >
      {place.tete === undefined ? null : <i className="chaine-trait" aria-hidden="true" />}
      <i className="chaine-point" aria-hidden="true" />
      {e.porte ? <p className="chaine-porte">{mots.horsUE}</p> : null}
      <p className="chaine-mot">{e.couche === null ? e.mot : <a href={`#couche-${e.couche}`}>{e.mot}</a>}</p>
      <div className="chaine-corps">
        <p className={e.brut ? "chaine-nom valeur" : "chaine-nom"}>
          {e.lien === null ? nom : <Lien href={e.lien}>{nom}</Lien>}
        </p>
        {e.details.map((d) => (
          <p key={d}>
            <Texte texte={d} />
          </p>
        ))}
        {e.niveau === null ? null : (
          <p>
            <span className="cache">{mots.niveau}</span>
            {e.niveau.dit}
          </p>
        )}
      </div>
    </li>
  );
}

/**
 * « Le fil »: one thread from a site to the seat that is retained, a point for each step (lib/donnees/fil.ts says which). It
 * is full where a fact is confirmed, in dashes where it is only probable; it turns blue at the gate where it leaves the
 * European Union, and stops before what is not known: a word says each of them beside the drawing. On one line on a computer,
 * upright on a phone. Several operators: the thread divides, one branch each, in the order of the record.
 */
export function Chaine({ fil, nom, langue, nue = false }: { fil: Fil; nom: string; langue: Langue; nue?: boolean }) {
  const { radiographie: t } = dictionnaire(langue);
  const mots = { niveau: t.champ(t.niveau, ""), horsUE: t.fil.horsUE };
  const plusieurs = fil.branches.length > 1;
  const colonnes = plusieurs ? 4 : 1 + Math.max(2, fil.branches[0]?.length ?? 0);
  const portes = fil.branches.map((branche) => branche.some((e) => e.porte));
  const rangDe = (e: EtapeDuFil, k: number) => (e.fin ? colonnes : k + 2);
  /** The step that the thread goes on to after another: past one that holds nobody, it is the one after it. */
  const suivante = (branche: readonly EtapeDuFil[], k: number, rang: number) => {
    const j = branche.findIndex((e, i) => i > k && e.trait !== "passe");
    const e = branche[j];
    return { suite: e, saut: e === undefined ? 1 : rangDe(e, j) - rang };
  };
  const etapes = fil.branches.flatMap((branche, i) => {
    const derniere = i === fil.branches.length - 1;
    let avant = fil.depart.dehors;
    return branche.map((e, k) => {
      const rang = rangDe(e, k);
      const { suite, saut } = suivante(branche, k, rang);
      const seule: Place = { rang, saut, porte: portes[i] === true };
      const place: Place = !plusieurs
        ? seule
        : {
            ...seule,
            ligne: i + 1,
            tete: k > 0 ? undefined : i === 0 ? "premiere" : derniere ? "derniere" : "milieu",
            bus: !derniere,
          };
      const seuil = branche[k + 1]?.porte === true;
      const vue = <Etape key={`${i}-${k}`} e={e} suite={suite} avant={avant} seuil={seuil} place={place} mots={mots} />;
      avant ||= e.dehors;
      return vue;
    });
  });
  const [seule = []] = plusieurs ? [] : fil.branches;
  const debut = suivante(seule, -1, 1);
  return (
    <ol
      className={[
        "chaine",
        // More steps than a line holds stay upright on a computer too.
        ...(colonnes > 6 ? [] : ["chaine-ligne"]),
        ...(plusieurs ? ["chaine-fourche"] : []),
        ...(nue ? ["chaine-nue"] : []),
      ].join(" ")}
      aria-label={nom}
      style={{ "--colonnes": colonnes, "--branches": fil.branches.length } as CSSProperties}
    >
      <Etape
        e={fil.depart}
        // Divided, the thread is full up to the first branch, whatever each of them is.
        suite={plusieurs ? fil.depart : debut.suite}
        avant={false}
        seuil={seule[0]?.porte === true}
        place={{ rang: 1, saut: debut.saut, porte: portes[0] === true }}
        mots={mots}
      />
      {etapes}
    </ol>
  );
}
