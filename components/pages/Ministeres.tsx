import { notFound } from "next/navigation";
import { Cartouche } from "@/components/coque/Cartouche";
import { Coque } from "@/components/coque/Coque";
import { TetePage } from "@/components/coque/TetePage";
import { Institutions } from "@/components/ministeres/Institutions";
import { Case, Fiche, Nom } from "@/components/texte/Fiche";
import { Lien } from "@/components/texte/Lien";
import { indisponible } from "@/lib/donnees/indisponible";
import { INSTITUTIONS } from "@/lib/donnees/institutions";
import { lecteur } from "@/lib/donnees/lecture";
import { langueDesDonnees } from "@/components/texte/Francais";
import { domainesServis, sitesDesMinisteres } from "@/lib/donnees/ministere-lecture";
import {
  estUnMinistere,
  groupesDe,
  lireMinisteres,
  type Ministere,
  nomEnMorceaux,
  PARTS,
  parPart,
} from "@/lib/donnees/ministeres";
import { domainesDeLEtat } from "@/lib/donnees/perimetre";
import { ouvertureDesSites } from "@/lib/donnees/ouvertures";
import { lireIndexSocietes } from "@/lib/donnees/radiographie";
import { traductionMinistere } from "@/lib/i18n/ministeres-en";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { titreDePage } from "@/lib/referencement";
import { sitePublic } from "@/lib/site";
import type { PropsPage } from "./proprietes";
import { TitrePage } from "@/components/coque/TitrePage";

/**
 * An official name, whole on a computer; on a phone it stops at its first comma, as the name in use does, and the page of
 * the ministry says it whole. Its link takes the row.
 */
function NomDuMinistere({ m, langue }: { m: Ministere; langue: Langue }) {
  const { avant, usuel, suite } = nomEnMorceaux(m.nom);
  return (
    <Lien href={chemin(langue, `/ministeres/${m.slug}`)} lang={langueDesDonnees(langue)}>
      {avant}
      <u>
        {usuel}
        {suite === "" ? null : <span className="suite">{suite}</span>}
      </u>
    </Lien>
  );
}

// The ministries (D.2, R8): those to which the DILA's Référentiel links measured sites, in alphabetical order (a list,
// never a ranking), each with its number of sites and their split by
// retained seat, in a table; then the institutions that no ministry holds.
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
  const parSite = new Map(sites.map((x) => [x.domaine, x]));
  const horsMinisteres = await domainesServis(
    INSTITUTIONS.flatMap((i) => (deLEtat.has(i.domaine) ? [i.domaine] : [])),
    etat.donnees.date,
  );
  if (horsMinisteres === null) indisponible();
  const ouverture = ouvertureDesSites(sites, groupesDe(sites, societes), societes, null, langue);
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
      <TetePage
        langue={langue}
        miettes={[{ nom: d.coque.navigation.ministeres, chemin: chemin(langue, "/ministeres") }]}
        titre={<TitrePage>{t.titre}</TitrePage>}
        cartouche={<Cartouche cases={ouverture.cases} />}
        phrases={ouverture.phrases}
        note={d.reponses.siegeRetenu}
      >
        {/* The démarches' page is also reached from here, but only once their index is published, so that the link never
            leads to « not found ». */}
        <p className="rangee-liens">
          <Lien href={chemin(langue, "/ministeres/comparer")}>{t.comparer.lien}</Lien>
          {etat.donnees.sommes["index/demarches.json"] === undefined ? null : (
            <Lien href={chemin(langue, "/demarches")}>{d.demarches.lien}</Lien>
          )}
        </p>
      </TetePage>
      <div className="tete-de-liste">
        <p id="ministeres-liste">{t.entete(nombre(ministeres.length))}</p>
        {/* On the English page the official names stay in French, each with a short descriptive translation (F.15). */}
        <p className="releve-note">
          {t.noteListe}
          {langue === "en" ? ` ${t.traductionNote}` : null}
        </p>
      </div>
      <Fiche
        titre="ministeres-liste"
        genre="m"
        colonnes="minmax(0,1fr) 3rem 4.5rem 3.5rem repeat(3,4.5rem)"
        entetes={[
          { nom: t.colonnes.ministere },
          { nom: t.colonnes.domaines, sorte: "n" },
          ...PARTS.map((part) => ({ nom: t.colonnes[part], sorte: "n" as const })),
        ]}
        place="5rem"
      >
        {ministeres.map((m) => {
          const siens = m.domaines.flatMap((x) => parSite.get(x) ?? []);
          const parts = parPart(siens);
          return (
            <tr key={m.id} role="row">
              <Nom>
                <NomDuMinistere m={m} langue={langue} />
                {/* The descriptive translation, on a line of its own: never a bracket next to the name's own. */}
                {langue === "en" && traductionMinistere(m.nom) !== null ? (
                  <span className="d">{traductionMinistere(m.nom)}</span>
                ) : null}
                {/* An entry that is no ministry (the SGDSN, the CNCT…) says what it is in the list too. */}
                {estUnMinistere(m.nom) ? null : <span className="d">{t.surtitreService}</span>}
              </Nom>
              <Case sorte="n" mot={t.unites.domaines(m.domaines.length)}>
                {nombre(m.domaines.length)}
              </Case>
              {PARTS.map((part) => (
                <Case
                  key={part}
                  sorte={parts[part] === 0 ? "n z" : part === "horsUE" ? "n hors-ue" : "n"}
                  mot={t.unites[part]}
                >
                  {nombre(parts[part])}
                </Case>
              ))}
            </tr>
          );
        })}
      </Fiche>
      <p className="releve-note">
        {t.colonnesNote} {t.repartitionNote}
      </p>
      {horsMinisteres.length === 0 ? null : <Institutions sites={horsMinisteres} societes={societes} langue={langue} />}
    </Coque>
  );
}
