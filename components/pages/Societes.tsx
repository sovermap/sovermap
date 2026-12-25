import { notFound } from "next/navigation";
import { Cartouche } from "@/components/coque/Cartouche";
import { Coque } from "@/components/coque/Coque";
import { TetePage } from "@/components/coque/TetePage";
import { ListeSocietes } from "@/components/societes/ListeSocietes";
import { OutilsTableau } from "@/components/societes/OutilsTableau";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { ouvertureDesSocietes } from "@/lib/donnees/ouvertures";
import { lireIndexSocietes } from "@/lib/donnees/radiographie";
import { societesTriees } from "@/lib/donnees/societes";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { chemin } from "@/lib/i18n/langue";
import { titreDePage } from "@/lib/referencement";
import { sitePublic } from "@/lib/site";
import type { PropsPage } from "./proprietes";
import { TitrePage } from "@/components/coque/TitrePage";

// The companies (D.2, R9): those that host or deliver the measured sites that day, in alphabetical order (a list,
// never a ranking), each with its retained seat (the farther of its own and its ultimate parent's) and the
// number of domains it serves, in a table. Behind a closed door, no
// data is read: « not found ».
export async function PageSocietes({ langue }: PropsPage) {
  // Behind a closed door, never rendered (« not found »); behind an open door, prepared at build from the day's
  // publication.
  if (!sitePublic()) notFound();
  const d = dictionnaire(langue);
  const t = d.societes;
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  const lu = etat.statut === "ok" ? await lecteur.fichier("index/exploitants.json") : etat;
  const index = lu.statut === "ok" ? lireIndexSocietes(lu.donnees) : null;
  if (lu.statut === "absent") notFound();
  if (index === null || etat.statut !== "ok") indisponible();
  const societes = societesTriees(index);
  const ouverture = ouvertureDesSocietes(index, langue);
  return (
    <Coque
      langue={langue}
      entete={{
        titre: titreDePage("/societes", t.titre, langue),
        description: t.description,
        adresse: "/societes",
        partage: "societe",
      }}
      large
    >
      <TetePage
        langue={langue}
        miettes={[{ nom: d.coque.navigation.societes, chemin: chemin(langue, "/societes") }]}
        titre={<TitrePage>{t.titre}</TitrePage>}
        cartouche={<Cartouche cases={ouverture.cases} />}
        phrases={ouverture.phrases}
        note={d.reponses.siegeRetenu}
      />
      <div className="tete-de-liste">
        <p id="societes-liste">{t.entete}</p>
        <p className="releve-note">{t.baseListe}</p>
      </div>
      <OutilsTableau
        corps="societes-lignes"
        langue={langue}
        tris={[
          { cle: "nom", libelle: t.tris.nom, sens: "croissant", numerique: false },
          { cle: "domaines", libelle: t.tris.domaines, sens: "decroissant", numerique: true },
        ]}
      />
      <ListeSocietes titre="societes-liste" liste={societes} corps="societes-lignes" langue={langue} />
    </Coque>
  );
}
