import { notFound } from "next/navigation";
import { Cartouche } from "@/components/coque/Cartouche";
import { Coque } from "@/components/coque/Coque";
import { TitrePage } from "@/components/coque/TitrePage";
import { TetePage } from "@/components/coque/TetePage";
import { Exploitants } from "@/components/societes/Exploitants";
import { OutilsTableau } from "@/components/societes/OutilsTableau";
import { Case, Fiche, Nom } from "@/components/texte/Fiche";
import { langueDesDonnees } from "@/components/texte/Francais";
import { Siege } from "@/components/texte/Siege";
import { Valeur } from "@/components/texte/Valeur";
import { type DemarcheServie, lireIndexDemarches, periodeDite, servieDe } from "@/lib/donnees/demarches";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { ouvertureDesDemarches } from "@/lib/donnees/ouvertures";
import { type IndexSocietes, lireIndexSocietes } from "@/lib/donnees/radiographie";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { siegeDeMesure } from "@/lib/i18n/sieges";
import { titreDePage } from "@/lib/referencement";
import { sitePublic } from "@/lib/site";
import type { PropsPage } from "./proprietes";

/**
 * The name of its address: a raw value, which breaks only after a dot (DESIGN.md § 6; a démarche's name may not be its
 * domain's web name, which a Radiographie shows).
 */
function Adresse({ d, langue }: { d: DemarcheServie; langue: Langue }) {
  const t = dictionnaire(langue).demarches;
  if (d.hote === null) return <span>{t.sansAdresse}</span>;
  return (
    <span className="valeur">
      <Valeur texte={d.hote} />
    </span>
  );
}

/**
 * Who serves it (servieDe), then from where: the companies of the day's index, linked to their page; a company the index
 * does not name that day says so, as the Radiographie does; or why there is none.
 */
function Servie({ d, societes, langue }: { d: DemarcheServie; societes: IndexSocietes; langue: Langue }) {
  const t = dictionnaire(langue).demarches;
  const s = servieDe(d.mesure, (cle) => societes.get(cle)?.nom);
  switch (s.sorte) {
    case "non mesuree":
      return <p className="z">{t.nonMesure}</p>;
    case "sans reponse":
      return <p className="z">{t.etats[s.etat]}</p>;
    case "servie":
      return (
        <>
          {s.societes.length === 0 ? (
            <p className="z">{t.sansSociete}</p>
          ) : (
            <p>
              <Exploitants cles={s.societes.map(({ cle }) => cle)} societes={societes} langue={langue} />
              {s.partiel ? <span className="releve-note"> {t.note(t.partiel)}</span> : null}
            </p>
          )}
          {d.mesure === null ? null : (
            <p>
              <Siege siege={siegeDeMesure(d.mesure, societes, langue)} />
            </p>
          )}
        </>
      );
    default: {
      const jamais: never = s;
      return jamais;
    }
  }
}

// The démarches (C.8, D.2): those the DINUM's Observatoire follows, the most used first (the volume of its edition:
// what D.2 asks here, never a ranking of hosts), each with the name of its address and the companies that serve it that
// day. Never a mark of the Observatoire. Behind a closed door, no data is read: « not found ».
export async function PageDemarches({ langue }: PropsPage) {
  // Behind a closed door, never rendered (« not found »); behind an open door, prepared at build from the day's
  // publication.
  if (!sitePublic()) notFound();
  const mots = dictionnaire(langue);
  const t = mots.demarches;
  const { nombre } = formats(langue);
  /** The language of the Observatoire's own words, when the page's is another. */
  const francais = langueDesDonnees(langue);
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  const lu = etat.statut === "ok" ? await lecteur.fichier("index/demarches.json") : etat;
  if (lu.statut === "absent") notFound();
  const index = lu.statut === "ok" ? lireIndexDemarches(lu.donnees) : null;
  const luSocietes = etat.statut === "ok" ? await lecteur.fichier("index/exploitants.json") : etat;
  const societes = luSocietes.statut === "ok" ? lireIndexSocietes(luSocietes.donnees) : null;
  if (index === null || societes === null || etat.statut !== "ok") indisponible();
  const periode = periodeDite(index.periode, langue);
  const ouverture = ouvertureDesDemarches(index.demarches, societes, langue);
  return (
    <Coque
      langue={langue}
      entete={{
        titre: titreDePage("/demarches", t.titre, langue),
        description: t.description,
        adresse: "/demarches",
      }}
      large
    >
      <TetePage
        langue={langue}
        miettes={[{ nom: mots.coque.navigation.demarches, chemin: chemin(langue, "/demarches") }]}
        titre={<TitrePage>{t.titre}</TitrePage>}
        cartouche={<Cartouche cases={ouverture.cases} />}
        phrases={ouverture.phrases}
        note={mots.reponses.siegeRetenu}
      >
        <p className="releve-note">{t.chapo}</p>
      </TetePage>
      <div className="tete-de-liste">
        <p id="demarches-liste">{t.tableau}</p>
        {/* On the English page the names stay in French, as the source gives them: said once here. */}
        <p className="releve-note">
          {t.noteVolume}
          {langue === "en" ? ` ${t.traductionNote}` : null}
        </p>
      </div>
      <OutilsTableau
        corps="demarches-lignes"
        langue={langue}
        tris={[
          { cle: "volume", libelle: t.tris.volume, sens: "decroissant", numerique: true },
          { cle: "nom", libelle: t.tris.nom, sens: "croissant", numerique: false },
        ]}
      />
      <Fiche
        titre="demarches-liste"
        genre="l"
        colonnes="minmax(0,1fr) 25rem 7rem"
        entetes={[
          { nom: t.colonnes.demarche },
          { nom: t.colonnes.volume, sorte: "n" },
          {
            nom: (
              <>
                <span>{t.colonnes.servie}</span> <span>{t.colonnes.siege}</span>
              </>
            ),
            sorte: "s",
          },
          { nom: t.colonnes.precision, sorte: "d" },
        ]}
        mots={[t.colonnes.servie, t.colonnes.siege]}
        retrait={langue === "en" ? "10.5rem" : "6rem"}
        place="7rem"
        corps="demarches-lignes"
      >
        {index.demarches.map((d) => (
          <tr key={d.id} role="row" data-nom={d.nom} data-volume={d.volumeTotal ?? -1}>
            {/* The Observatoire's words, in French: said so on an English page (WCAG 3.1.2). */}
            <Nom lang={francais}>{d.nom}</Nom>
            {d.volumeTotal === null ? (
              <Case sorte="n z">{t.sansVolume}</Case>
            ) : (
              <Case sorte="n">{nombre(d.volumeTotal)}</Case>
            )}
            <Case sorte="s">
              <Servie d={d} societes={societes} langue={langue} />
            </Case>
            <Case sorte="d">
              <div className="a-la-suite">
                <Adresse d={d} langue={langue} />{" "}
                <span>
                  <span className="point-milieu">· </span>
                  <span lang={francais}>{d.perimetre}</span>
                </span>
              </div>
            </Case>
          </tr>
        ))}
      </Fiche>
      <p className="releve-note">{t.source(String(index.edition), periode)}</p>
    </Coque>
  );
}
