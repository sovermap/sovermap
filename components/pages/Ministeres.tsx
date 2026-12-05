import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { exigerAdressePropre } from "@/lib/adresse-propre";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { langueDesDonnees } from "@/components/texte/Francais";
import { estUnMinistere, lireMinisteres } from "@/lib/donnees/ministeres";
import { traductionMinistere } from "@/lib/i18n/ministeres-en";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { alternatesDe, partageDe } from "@/lib/referencement";
import { sitePublic } from "@/lib/site";
import type { PropsPage } from "./proprietes";
import { MarqueDeTitre } from "@/components/coque/Logo";

export function metadonneesMinisteres(langue: Langue): Metadata {
  const d = dictionnaire(langue);
  return {
    title: d.ministeres.titreMeta,
    description: d.ministeres.description,
    alternates: alternatesDe(langue, "/ministeres"),
    openGraph: partageDe("ministere", d.meta.titre(d.ministeres.titreMeta), d.ministeres.description, langue),
  };
}

// The ministries (D.2, R8): those to which the DILA's Référentiel links measured sites, in alphabetical order (a list,
// never a ranking), each with its number of domains, in a table (point 11, Q2 A, chosen by the owner on 22/11/2026).
// Behind a closed door, no data is read: « not found ».
export async function PageMinisteres({ langue, searchParams }: PropsPage) {
  // Behind a closed door, never rendered (« not found »); behind an open door, rendered on demand with the day's data,
  // never frozen at build time (its caching: D.4).
  if (!sitePublic()) notFound();
  await exigerAdressePropre(chemin(langue, "/ministeres"), searchParams);
  await connection();
  const d = dictionnaire(langue);
  const t = d.ministeres;
  const { nombre } = formats(langue);
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  const lu = etat.statut === "ok" ? await lecteur.fichier("index/ministeres.json") : etat;
  if (lu.statut === "absent") notFound();
  const ministeres = lu.statut === "ok" ? lireMinisteres(lu.donnees) : null;
  if (ministeres === null || etat.statut !== "ok") indisponible();
  return (
    <Coque langue={langue} traduction="/ministeres" large>
      <FilAriane
        langue={langue}
        miettes={[{ nom: d.coque.navigation.ministeres, chemin: chemin(langue, "/ministeres") }]}
      />
      <h1 className="titre-page titre-marque">
        <MarqueDeTitre />
        {t.titre}
      </h1>
      <p className="chapo">{t.chapo}</p>
      {/* The démarches' page (C.8, D.2) is reached from here, not from the navigation, which keeps its seven items; only
          once their index is published, so that the link never leads to « not found ». */}
      {etat.donnees.sommes["index/demarches.json"] === undefined ? null : (
        <p className="releve-note">
          <Link href={chemin(langue, "/demarches")} prefetch={false}>
            {d.demarches.lien}
          </Link>
        </p>
      )}
      <p className="releve-note">
        <Link href={chemin(langue, "/ministeres/comparer")} prefetch={false}>
          {t.comparer.lien}
        </Link>
      </p>
      <p className="releve-note" id="ministeres-liste">
        {t.entete(nombre(ministeres.length))}
      </p>
      {/* On the English page the official names stay in French, each with a short descriptive translation (F.15). */}
      {langue === "en" ? <p className="releve-note">{t.traductionNote}</p> : null}
      <table className="releve-table liste-releve" aria-labelledby="ministeres-liste">
        <thead>
          <tr>
            <th scope="col">{t.colonnes.ministere}</th>
            <th scope="col" className="nombre">
              {t.colonnes.domaines}
            </th>
          </tr>
        </thead>
        <tbody>
          {ministeres.map((m) => (
            <tr key={m.id}>
              <th scope="row">
                <Link href={chemin(langue, `/ministeres/${m.slug}`)} prefetch={false} lang={langueDesDonnees(langue)}>
                  {m.nom}
                </Link>
                {/* An entry that is no ministry (the SGDSN, the CNCT…) says what it is in the list too (F.8). */}
                {estUnMinistere(m.nom) ? null : <span className="releve-note"> · {t.surtitreService}</span>}
                {/* The descriptive translation, on a line of its own: never a bracket next to the name's own (F.15). */}
                {langue === "en" && traductionMinistere(m.nom) !== null ? (
                  <span className="liste-controle">{traductionMinistere(m.nom)}</span>
                ) : null}
              </th>
              <td className="nombre valeur">{nombre(m.domaines.length)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Coque>
  );
}
