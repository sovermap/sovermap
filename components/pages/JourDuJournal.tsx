import { notFound } from "next/navigation";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { Lien } from "@/components/texte/Lien";
import { LienDuSite } from "@/components/texte/LienDuSite";
import { Valeur } from "@/components/texte/Valeur";
import { phrasesDesPreuves } from "@/lib/donnees/historique-lecture";
import { cheminJour, estJour, joursPublies, lireJour, parCouche, sansListe } from "@/lib/donnees/journal";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { domainesDeLEtat } from "@/lib/donnees/perimetre";
import { lireIndexSocietes } from "@/lib/donnees/radiographie";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin } from "@/lib/i18n/langue";
import { avecMajuscule, phraseDuChangement } from "@/lib/journal-phrases";
import { lienRadiographie } from "@/lib/liens";
import type { PropsPageA } from "./proprietes";
import { TitrePage } from "@/components/coque/TitrePage";
import { Texte } from "@/components/texte/Texte";

// A day of the journal (D.2, R10): its confirmed changes by layer, each domain leading to its Radiographie (in English,
// to the French one beyond the « État » perimeter: plan K). A day the state does not publish: « not found ». Behind a
// closed door, no data is read: « not found ».
export async function PageJour({ langue, params }: PropsPageA<"date">) {
  const d = dictionnaire(langue);
  const t = d.journal;
  const { dateDite: jourDe, nombre } = formats(langue);
  const { date } = await params;
  if (!estJour(date)) notFound();
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  if (etat.statut !== "ok") indisponible();
  if (!joursPublies(etat.donnees).includes(date)) notFound();
  const lu = await lecteur.fichier(cheminJour(date));
  const jour = lu.statut === "ok" ? lireJour(lu.donnees) : null;
  if (jour === null) indisponible();
  // The English page leads each domain to its English Radiographie when it has one (the « État » perimeter).
  const deLEtat = langue === "en" && jour.changements.length > 0 ? await domainesDeLEtat() : new Set<string>();
  if (deLEtat === "indisponible") indisponible();
  // The companies' names and seats, for the sentences.
  const indexLu = jour.changements.length > 0 ? await lecteur.fichier("index/exploitants.json") : null;
  const societes = indexLu === null ? new Map() : indexLu.statut === "ok" ? lireIndexSocietes(indexLu.donnees) : null;
  if (societes === null) indisponible();
  const raison = sansListe(jour);
  // What the proofs alone made of the home page's figure that day.
  const phrases = await phrasesDesPreuves(langue);
  if (phrases === "indisponible") indisponible();
  const preuves = phrases.get(date);
  return (
    <Coque
      langue={langue}
      entete={{
        titre: t.titreJour(jourDe(date)),
        description: t.descriptionJour(jourDe(date)),
        adresse: `/journal/${date}`,
        // A day of the journal is never indexed: one a day, all alike; its links are followed (docs/referencement.md).
        horsIndex: true,
      }}
    >
      <FilAriane
        langue={langue}
        miettes={[
          { nom: d.coque.navigation.journal, chemin: chemin(langue, "/journal") },
          { nom: jourDe(date), chemin: chemin(langue, `/journal/${date}`) },
        ]}
      />
      <p className="etiquette-capitales">{t.titre}</p>
      <TitrePage>{t.jour(jourDe(date))}</TitrePage>
      {raison !== null ? (
        <>
          <p className="chapo">
            <Texte texte={t[raison]} />
          </p>
          {preuves === undefined ? null : <p>{preuves}</p>}
        </>
      ) : (
        <>
          <p className="chapo">
            <Texte texte={t.changements(jour.changements.length, nombre(jour.changements.length))} />
          </p>
          {jour.reglesChangees ? <p>{t.seulsCertains}</p> : null}
          {preuves === undefined ? null : <p>{preuves}</p>}
          {parCouche(jour.changements).map(([couche, liste]) => (
            <section key={couche} className="releve" aria-labelledby={`couche-${couche}`}>
              <h2 id={`couche-${couche}`}>{t.couches[couche]}</h2>
              <ul className="liste-societes">
                {liste.map((c) => (
                  <li key={`${c.domaine}-${c.avant}-${c.apres}`}>
                    <LienDuSite lien={lienRadiographie(langue, c.domaine, deLEtat)} className="valeur">
                      <Valeur texte={c.domaine} />
                    </LienDuSite>
                    <p>
                      <Texte texte={avecMajuscule(phraseDuChangement(c, societes, langue))} />
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
      <p>
        <Lien href={chemin(langue, "/journal")}>{t.retour}</Lien>
      </p>
    </Coque>
  );
}
