import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { LienDuSite } from "@/components/texte/LienDuSite";
import { Valeur } from "@/components/texte/Valeur";
import { exigerAdressePropre } from "@/lib/adresse-propre";
import { cheminJour, estJour, joursPublies, lireJour, parCouche } from "@/lib/donnees/journal";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { domainesDeLEtat } from "@/lib/donnees/perimetre";
import { lireIndexSocietes } from "@/lib/donnees/radiographie";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { avecMajuscule, phraseDuChangement } from "@/lib/journal-phrases";
import { lienRadiographie } from "@/lib/liens";
import { alternatesDe, partageDe, robotsDe } from "@/lib/referencement";
import type { PropsPageA, PropsRouteA } from "./proprietes";
import { MarqueDeTitre } from "@/components/coque/Logo";

export async function metadonneesJour(langue: Langue, { params }: PropsRouteA<"date">): Promise<Metadata> {
  const d = dictionnaire(langue);
  const t = d.journal;
  const { date: jourDe } = formats(langue);
  const { date } = await params;
  // A day of the journal is never indexed: one a day, all alike; its links are followed (docs/referencement.md).
  return estJour(date)
    ? {
        title: t.titreJour(jourDe(date)),
        description: t.descriptionJour(jourDe(date)),
        alternates: alternatesDe(langue, `/journal/${date}`),
        robots: robotsDe(false),
        openGraph: partageDe(
          "accueil",
          d.meta.titre(t.titreJour(jourDe(date))),
          t.descriptionJour(jourDe(date)),
          langue,
        ),
      }
    : {};
}

// A day of the journal (D.2, R10): its confirmed changes by layer, each domain leading to its Radiographie (in English,
// to the French one beyond the « État » perimeter: plan K). A day the state does not publish: « not found ». Behind a
// closed door, no data is read: « not found ».
export async function PageJour({ langue, params, searchParams }: PropsPageA<"date">) {
  const d = dictionnaire(langue);
  const t = d.journal;
  const { date: jourDe, nombre } = formats(langue);
  const { date } = await params;
  if (!estJour(date)) notFound();
  await exigerAdressePropre(chemin(langue, `/journal/${date}`), searchParams);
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
  return (
    <Coque langue={langue} traduction={`/journal/${date}`}>
      <FilAriane
        langue={langue}
        miettes={[
          { nom: d.coque.navigation.journal, chemin: chemin(langue, "/journal") },
          { nom: jourDe(date), chemin: chemin(langue, `/journal/${date}`) },
        ]}
      />
      <p className="etiquette-capitales">{t.titre}</p>
      <h1 className="titre-page titre-marque">
        <MarqueDeTitre />
        {t.jour(jourDe(date))}
      </h1>
      {jour.etatInitial ? (
        <p className="chapo">{t.etatInitial}</p>
      ) : jour.reglesChangees ? (
        <p className="chapo">{t.reglesChangees}</p>
      ) : (
        <>
          <p className="chapo">{t.changements(jour.changements.length, nombre(jour.changements.length))}</p>
          {parCouche(jour.changements).map(([couche, liste]) => (
            <section key={couche} className="releve" aria-labelledby={`couche-${couche}`}>
              <h2 id={`couche-${couche}`}>{t.couches[couche]}</h2>
              <ul className="liste-societes">
                {liste.map((c) => (
                  <li key={`${c.domaine}-${c.avant}-${c.apres}`}>
                    <LienDuSite lien={lienRadiographie(langue, c.domaine, deLEtat)} className="valeur">
                      <Valeur texte={c.domaine} />
                    </LienDuSite>
                    <p>{avecMajuscule(phraseDuChangement(c, societes, langue))}</p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
      <p>
        <Link href={chemin(langue, "/journal")} prefetch={false}>
          {t.retour}
        </Link>
      </p>
    </Coque>
  );
}
