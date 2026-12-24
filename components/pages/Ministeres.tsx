import { notFound } from "next/navigation";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { Institutions } from "@/components/ministeres/Institutions";
import { Lien } from "@/components/texte/Lien";
import { indisponible } from "@/lib/donnees/indisponible";
import { INSTITUTIONS } from "@/lib/donnees/institutions";
import { lecteur } from "@/lib/donnees/lecture";
import { langueDesDonnees } from "@/components/texte/Francais";
import { domainesServis, sitesDesMinisteres } from "@/lib/donnees/ministere-lecture";
import { estUnMinistere, groupesDe, lireMinisteres } from "@/lib/donnees/ministeres";
import { domainesDeLEtat } from "@/lib/donnees/perimetre";
import { phrasesDesSites } from "@/lib/donnees/phrases";
import { lireIndexSocietes } from "@/lib/donnees/radiographie";
import { traductionMinistere } from "@/lib/i18n/ministeres-en";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin } from "@/lib/i18n/langue";
import { titreDePage } from "@/lib/referencement";
import { sitePublic } from "@/lib/site";
import type { PropsPage } from "./proprietes";
import { TitrePage } from "@/components/coque/TitrePage";
import { Texte } from "@/components/texte/Texte";

// The ministries (D.2, R8): those to which the DILA's Référentiel links measured sites, in alphabetical order (a list,
// never a ranking), each with its number of domains, in a table; then the institutions that no ministry holds.
// Behind a closed door, no data is read: « not found ».
export async function PageMinisteres({ langue }: PropsPage) {
  // Behind a closed door, never rendered (« not found »); behind an open door, prepared at build from the day's
  // publication.
  if (!sitePublic()) notFound();
  const d = dictionnaire(langue);
  const t = d.ministeres;
  const { nombre } = formats(langue);
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  const lu = etat.statut === "ok" ? await lecteur.fichier("index/ministeres.json") : etat;
  if (lu.statut === "absent") notFound();
  const ministeres = lu.statut === "ok" ? lireMinisteres(lu.donnees) : null;
  const luSocietes = etat.statut === "ok" ? await lecteur.fichier("index/exploitants.json") : etat;
  const societes = luSocietes.statut === "ok" ? lireIndexSocietes(luSocietes.donnees) : null;
  if (ministeres === null || societes === null || etat.statut !== "ok") indisponible();
  const sites = await sitesDesMinisteres(ministeres, etat.donnees.date);
  const deLEtat = await domainesDeLEtat();
  if (sites === null || deLEtat === "indisponible") indisponible();
  const horsMinisteres = await domainesServis(
    INSTITUTIONS.flatMap((i) => (deLEtat.has(i.domaine) ? [i.domaine] : [])),
    etat.donnees.date,
  );
  if (horsMinisteres === null) indisponible();
  return (
    <Coque
      langue={langue}
      entete={{
        titre: titreDePage("/ministeres", t.titre, langue),
        description: t.description,
        adresse: "/ministeres",
        partage: "ministere",
      }}
      large
    >
      <FilAriane
        langue={langue}
        miettes={[{ nom: d.coque.navigation.ministeres, chemin: chemin(langue, "/ministeres") }]}
      />
      <TitrePage>{t.titre}</TitrePage>
      <p className="chapo">
        <Texte texte={phrasesDesSites(sites, groupesDe(sites, societes), langue, "leurs").join(" ")} />
      </p>
      <p className="releve-note">
        {d.reponses.siegeRetenu} {t.chapo}
      </p>
      {/* The démarches' page is also reached from here, but only once their index is published, so that the link never
          leads to « not found ». */}
      <p className="releve-note rangee-liens">
        <Lien href={chemin(langue, "/ministeres/comparer")}>{t.comparer.lien}</Lien>
        {etat.donnees.sommes["index/demarches.json"] === undefined ? null : (
          <Lien href={chemin(langue, "/demarches")}>{d.demarches.lien}</Lien>
        )}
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
                <Lien href={chemin(langue, `/ministeres/${m.slug}`)} lang={langueDesDonnees(langue)}>
                  {m.nom}
                </Lien>
                {/* An entry that is no ministry (the SGDSN, the CNCT…) says what it is in the list too (F.8). */}
                {estUnMinistere(m.nom) ? null : <span className="liste-controle">{t.surtitreService}</span>}
                {/* The descriptive translation, on a line of its own: never a bracket next to the name's own (F.15). */}
                {langue === "en" && traductionMinistere(m.nom) !== null ? (
                  <span className="liste-controle">{traductionMinistere(m.nom)}</span>
                ) : null}
              </th>
              <td className="nombre">{nombre(m.domaines.length)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {horsMinisteres.length === 0 ? null : <Institutions sites={horsMinisteres} societes={societes} langue={langue} />}
    </Coque>
  );
}
