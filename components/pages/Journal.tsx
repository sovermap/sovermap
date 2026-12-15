import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { cheminJour, joursPublies, lireJour, partagerJours, sansListe } from "@/lib/donnees/journal";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { cheminFlux } from "@/lib/journal-flux";
import { alternatesDe, partageDe, titreDePage } from "@/lib/referencement";
import { sitePublic } from "@/lib/site";
import type { PropsPage } from "./proprietes";
import { MarqueDeTitre } from "@/components/coque/Logo";

export function metadonneesJournal(langue: Langue): Metadata {
  const d = dictionnaire(langue);
  const titre = titreDePage("/journal", d.journal.titre, langue);
  return {
    title: titre,
    description: d.journal.description,
    // The Atom feed of the journal (point 13, § 10), announced to feed readers, in the page's language.
    alternates: {
      ...alternatesDe(langue, "/journal"),
      types: { "application/atom+xml": [{ url: cheminFlux(langue), title: d.journal.flux.titre }] },
    },
    openGraph: partageDe("accueil", d.meta.titre(titre), d.journal.description, langue),
  };
}

// The journal (D.2, R10): every published day, the latest first, with its number of confirmed changes, or why it has
// none (the first day; a day of new rules). Behind a closed door, no data is read: « not found ».
export async function PageJournal({ langue }: PropsPage) {
  // Behind a closed door, never rendered (« not found »); behind an open door, prepared at build from the day's
  // publication (chantier 7, B.1).
  if (!sitePublic()) notFound();
  const d = dictionnaire(langue);
  const t = d.journal;
  const { date: jourDe, nombre } = formats(langue);
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  if (etat.statut !== "ok") indisponible();
  const jours = await Promise.all(
    joursPublies(etat.donnees).map(async (date) => {
      const lu = await lecteur.fichier(cheminJour(date));
      return { date, jour: lu.statut === "ok" ? lireJour(lu.donnees) : null };
    }),
  );
  // The days that carry changes come first, in full; the others (no change, the first day, a day of new rules) are folded.
  const { avecChangements, autres } = partagerJours(jours);
  const ligne = ({ date, jour }: (typeof jours)[number]) => {
    const raison = jour === null ? null : sansListe(jour);
    return (
      <li key={date}>
        <Link href={chemin(langue, `/journal/${date}`)} prefetch={false}>
          {t.jour(jourDe(date))}
        </Link>
        <p>
          {jour === null
            ? d.radiographie.indisponible
            : raison !== null
              ? t[raison]
              : t.changements(jour.changements.length, nombre(jour.changements.length))}
        </p>
      </li>
    );
  };
  return (
    <Coque langue={langue} traduction="/journal">
      <FilAriane langue={langue} miettes={[{ nom: d.coque.navigation.journal, chemin: chemin(langue, "/journal") }]} />
      <h1 className="titre-page titre-marque">
        <MarqueDeTitre />
        {t.titre}
      </h1>
      <p className="chapo">{t.chapo}</p>
      {/* A file, not a page: a plain link (no prefetch, no navigation of the app). */}
      <p className="releve-note">
        <a href={cheminFlux(langue)} type="application/atom+xml">
          {t.flux.lien}
        </a>
      </p>
      <p className="releve-note">{t.noteJours}</p>
      {avecChangements.length > 0 ? <ul className="liste-societes">{avecChangements.map(ligne)}</ul> : null}
      {autres.length > 0 ? (
        <details className="journal-autres">
          <summary>{t.autresJours(autres.length, nombre(autres.length))}</summary>
          <ul className="liste-societes">{autres.map(ligne)}</ul>
        </details>
      ) : null}
    </Coque>
  );
}
