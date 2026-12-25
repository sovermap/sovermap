import { notFound } from "next/navigation";
import { Cartouche } from "@/components/coque/Cartouche";
import { Coque } from "@/components/coque/Coque";
import { TitrePage } from "@/components/coque/TitrePage";
import { TetePage } from "@/components/coque/TetePage";
import { HistoriqueBarres } from "@/components/historique/Barres";
import { JoursDeCollecte, Sources } from "@/components/qualite/Commun";
import { Details } from "@/components/qualite/Details";
import { Reglettes } from "@/components/qualite/Reglettes";
import { fraicheurDe } from "@/lib/donnees/fraicheur";
import { effetsDesPreuves, lireRejeu, lireSerie, reglesDeLEtat, serieAvecRejeu } from "@/lib/donnees/historique";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { maintenant } from "@/lib/donnees/maintenant";
import { ouvertureDeLaQualite } from "@/lib/donnees/ouvertures";
import { copiesDatees, qualiteDe } from "@/lib/donnees/qualite";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { chemin } from "@/lib/i18n/langue";
import { titreDePage } from "@/lib/referencement";
import type { PropsPage } from "./proprietes";

// The Quality page (D.2, EX-16): what the day's collection measured and how it was checked. Behind a closed door, no
// data is read: the page answers « not found ». Its form is the guards' scales,
// then the figures of the day as term-value rows.
export async function PageQualite({ langue }: PropsPage) {
  const t = dictionnaire(langue).qualite;
  const lu = await lecteur.etat();
  if (lu.statut === "porte fermée") notFound();
  // Unreadable today (and no copy of the day before): an error, never kept by the CDN; « not published » is only for
  // a state that does not exist yet.
  if (lu.statut === "indisponible") indisponible();
  const heure = await maintenant();
  // The figure's history, only days measured with the same rules: nothing is shown when there is none, but a file that
  // cannot be read is an error, like the state's (the page would leave out what the proofs did to the figure).
  const histoire = lu.statut === "ok" ? await lecteur.fichier("agregats/historique.json") : null;
  if (histoire?.statut === "indisponible") indisponible();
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
  // The copies kept with a date (the lists, the files the site is made from): their age is said, with the build's time.
  const copies = lu.statut === "ok" ? copiesDatees(lu.donnees.brut) : [];
  const ouverture = q === null ? { cases: [], phrases: [] } : ouvertureDeLaQualite(q, langue);
  return (
    <Coque
      langue={langue}
      entete={{ titre: titreDePage("/qualite", t.titre, langue), description: t.description, adresse: "/qualite" }}
    >
      <TetePage
        langue={langue}
        miettes={[{ nom: dictionnaire(langue).coque.navigation.qualite, chemin: chemin(langue, "/qualite") }]}
        titre={<TitrePage>{t.titre}</TitrePage>}
        cartouche={<Cartouche cases={ouverture.cases} />}
        phrases={ouverture.phrases}
        {...(q === null ? {} : { note: <JoursDeCollecte q={q} langue={langue} /> })}
      />
      {q === null || f === null ? (
        <p className="note">{t.nonPublie}</p>
      ) : (
        <>
          <Reglettes q={q} f={f} langue={langue} />
          <Details q={q} langue={langue} />
          <HistoriqueBarres
            serie={serie}
            effets={histoire?.statut === "ok" ? effetsDesPreuves(histoire.donnees) : []}
            langue={langue}
          />
          <Sources q={q} copies={copies} maintenant={heure} langue={langue} />
        </>
      )}
    </Coque>
  );
}
