import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { HistoriqueBarres } from "@/components/historique/Barres";
import { EnTete, JoursRecents, Sources } from "@/components/qualite/Commun";
import { Details } from "@/components/qualite/Details";
import { Reglettes } from "@/components/qualite/Reglettes";
import { exigerAdressePropre } from "@/lib/adresse-propre";
import { fraicheurDe } from "@/lib/donnees/fraicheur";
import { lireRejeu, lireSerie, reglesDeLEtat, serieAvecRejeu } from "@/lib/donnees/historique";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { maintenant } from "@/lib/donnees/maintenant";
import { qualiteDe } from "@/lib/donnees/qualite";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { alternatesDe, partageDe } from "@/lib/referencement";
import type { PropsPage } from "./proprietes";

export function metadonneesQualite(langue: Langue): Metadata {
  const d = dictionnaire(langue);
  return {
    title: d.qualite.titre,
    description: d.qualite.description,
    alternates: alternatesDe(langue, "/qualite"),
    openGraph: partageDe("accueil", d.meta.titre(d.qualite.titre), d.qualite.description, langue),
  };
}

// The Quality page (D.2, EX-16): what the day's collection measured and how it was checked. Behind a closed door, no
// data is read: the page answers « not found ». Its form is the guards' scales (point 09, Q1 B, chosen by the owner on
// 22/11/2026), then the figures of the day as term-value rows.
export async function PageQualite({ langue, searchParams }: PropsPage) {
  await exigerAdressePropre(chemin(langue, "/qualite"), searchParams);
  // Rendered at each request, never at build time: connection() before any read (the review of PR 22).
  await connection();
  const t = dictionnaire(langue).qualite;
  const lu = await lecteur.etat();
  if (lu.statut === "porte fermée") notFound();
  // Unreadable today (and no copy of the day before): an error, never kept by the CDN; « not published » is only for
  // a state that does not exist yet.
  if (lu.statut === "indisponible") indisponible();
  const heure = await maintenant();
  // The figure's history, only days measured with the same rules (a file that is absent or unreadable shows nothing).
  const histoire = lu.statut === "ok" ? await lecteur.fichier("agregats/historique.json") : null;
  const mesuree =
    histoire?.statut === "ok" ? lireSerie(histoire.donnees) : { jours: [], ecartes: false, autres: false };
  // The days replayed with the rules of today (K.2), published apart and checked by their own sum: used only when they were
  // replayed with the rules of this very state, else the measured days alone.
  const rejeu = lu.statut === "ok" ? await lecteur.fichierAPart("rejeu/historique-rejoue.json") : null;
  const serie = serieAvecRejeu(
    mesuree,
    rejeu?.statut === "ok" ? lireRejeu(rejeu.donnees) : null,
    lu.statut === "ok" ? reglesDeLEtat(lu.donnees.brut) : null,
  );
  const q = lu.statut === "ok" ? qualiteDe(lu.donnees) : null;
  const f = q === null ? null : fraicheurDe(q, heure);
  return (
    <Coque langue={langue} traduction="/qualite">
      <FilAriane langue={langue} miettes={[{ nom: t.titre, chemin: chemin(langue, "/qualite") }]} />
      <h1 className="titre-page">{t.titre}</h1>
      <p className="chapo">{t.chapo}</p>
      {q === null || f === null ? (
        <p className="note">{t.nonPublie}</p>
      ) : (
        <>
          <EnTete q={q} f={f} langue={langue} />
          <Reglettes q={q} f={f} langue={langue} />
          <Details q={q} langue={langue} />
          <HistoriqueBarres serie={serie} langue={langue} />
          <JoursRecents q={q} langue={langue} />
          <Sources q={q} langue={langue} />
        </>
      )}
    </Coque>
  );
}
