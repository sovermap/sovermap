import { notFound } from "next/navigation";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { Lien } from "@/components/texte/Lien";
import { phrasesDesPreuves } from "@/lib/donnees/historique-lecture";
import { cheminJour, joursPublies, lireJour, partagerJours, sansListe } from "@/lib/donnees/journal";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin } from "@/lib/i18n/langue";
import { cheminFlux } from "@/lib/journal-flux";
import { titreDePage } from "@/lib/referencement";
import { sitePublic } from "@/lib/site";
import type { PropsPage } from "./proprietes";
import { TitrePage } from "@/components/coque/TitrePage";
import { Texte } from "@/components/texte/Texte";

// The journal (D.2, R10): every published day, the latest first, with its number of confirmed changes, or why it has
// none (the first day; a day of new rules). Behind a closed door, no data is read: « not found ».
export async function PageJournal({ langue }: PropsPage) {
  // Behind a closed door, never rendered (« not found »); behind an open door, prepared at build from the day's
  // publication.
  if (!sitePublic()) notFound();
  const d = dictionnaire(langue);
  const t = d.journal;
  const { dateDite: jourDe, nombre, nombreDit } = formats(langue);
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  if (etat.statut !== "ok") indisponible();
  const jours = await Promise.all(
    joursPublies(etat.donnees).map(async (date) => {
      const lu = await lecteur.fichier(cheminJour(date));
      return { date, jour: lu.statut === "ok" ? lireJour(lu.donnees) : null };
    }),
  );
  // The days that carry changes are listed, each with its link, and those when the proofs moved the home page's figure; the
  // others (no change, the first day, a day of new rules) are said once, in one sentence, with no entry of their own.
  const preuves = await phrasesDesPreuves(langue);
  if (preuves === "indisponible") indisponible();
  const { avecChangements, autres } = partagerJours(jours, preuves);
  const dernier = avecChangements.find(({ jour }) => jour !== null && jour.changements.length > 0);
  const n = dernier?.jour?.changements.length ?? 0;
  const phrase =
    dernier === undefined ? [] : [d.reponses.journal.phrase(jourDe(dernier.date), { n, texte: nombreDit(n) })];
  const ligne = ({ date, jour }: (typeof jours)[number]) => {
    const compte =
      jour === null || sansListe(jour) !== null
        ? null
        : t.changements(jour.changements.length, nombre(jour.changements.length));
    const textes = jour === null ? [d.radiographie.indisponible] : [compte, preuves.get(date) ?? null];
    return (
      <li key={date}>
        <Lien href={chemin(langue, `/journal/${date}`)}>{t.jour(jourDe(date))}</Lien>
        {textes.map((texte) => (texte === null ? null : <p key={texte}>{texte}</p>))}
      </li>
    );
  };
  return (
    <Coque
      langue={langue}
      entete={{
        titre: titreDePage("/journal", t.titre, langue),
        description: t.description,
        adresse: "/journal",
        flux: true,
      }}
    >
      <FilAriane langue={langue} miettes={[{ nom: d.coque.navigation.journal, chemin: chemin(langue, "/journal") }]} />
      <TitrePage>{t.titre}</TitrePage>
      <p className="chapo">
        <Texte texte={[...phrase, t.chapo].join(" ")} />
      </p>
      {/* A file, not a page: a plain link (no prefetch, no navigation of the app). */}
      <p className="releve-note">
        <a href={cheminFlux(langue)} type="application/atom+xml">
          {t.flux.lien}
        </a>
      </p>
      <p className="releve-note">{t.noteJours}</p>
      {avecChangements.length > 0 ? <ul className="liste-societes">{avecChangements.map(ligne)}</ul> : null}
      {autres.length > 0 ? (
        <p className="releve-note">{t.autresJours(autres.length, nombreDit(autres.length))}</p>
      ) : null}
    </Coque>
  );
}
