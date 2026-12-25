import { notFound, permanentRedirect } from "next/navigation";
import { Cartouche } from "@/components/coque/Cartouche";
import { Coque } from "@/components/coque/Coque";
import { TetePage } from "@/components/coque/TetePage";
import { Serveurs } from "@/components/ministeres/Serveurs";
import { Citer } from "@/components/texte/Citer";
import { DernierChangement } from "@/components/texte/DernierChangement";
import { Lien } from "@/components/texte/Lien";
import { adresseComparer } from "@/lib/comparer-adresse";
import { langueDesDonnees } from "@/components/texte/Francais";
import { traductionMinistere } from "@/lib/i18n/ministeres-en";
import { LienDuSite } from "@/components/texte/LienDuSite";
import { Paires } from "@/components/texte/Paires";
import { Siege } from "@/components/texte/Siege";
import { Valeur } from "@/components/texte/Valeur";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { adresseActuelle, domainesServis, estSlug, ministereDe } from "@/lib/donnees/ministere-lecture";
import { estUnMinistere, groupesDe, libelleLigne, nomUsuel, parCategorie } from "@/lib/donnees/ministeres";
import { domainesDeLEtat } from "@/lib/donnees/perimetre";
import { ouvertureDesSites } from "@/lib/donnees/ouvertures";
import { descriptionDuMinistere } from "@/lib/donnees/phrases";
import { estHorsUE, lireIndexSocietes } from "@/lib/donnees/radiographie";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin } from "@/lib/i18n/langue";
import { nomAffiche } from "@/lib/i18n/noms";
import { siegeDeSociete } from "@/lib/i18n/sieges";
import { lienRadiographie } from "@/lib/liens";
import { titreOnglet } from "@/lib/titre-onglet";
import type { PropsPageA } from "./proprietes";
import { TitrePage } from "@/components/coque/TitrePage";

// A ministry's page (D.2, R8): its domains, how many fall in each category of seat, and the domains grouped by the
// company that serves them, each leading to its Radiographie (in English, to the French one beyond the « État »
// perimeter: plan K). First version: each domain's records are read (cached); a per-ministry index will lighten it
// (D.4). Behind a closed door, no data is read: « not found ».
export async function PageMinistere({ langue, params }: PropsPageA<"slug">) {
  const d = dictionnaire(langue);
  const t = d.ministeres;
  const { nombre } = formats(langue);
  const { slug } = await params;
  if (!estSlug(slug)) notFound();
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  if (etat.statut !== "ok") indisponible();
  const m = await ministereDe(slug);
  if (m === "indisponible") indisponible();
  if (m === null) {
    const suite = await adresseActuelle(slug);
    if (suite !== null) permanentRedirect(chemin(langue, `/ministeres/${suite}`));
    notFound();
  }
  // A record that cannot be read is an error, never « non déterminé » kept by the CDN (lib/donnees/ministere-lecture.ts).
  const luSocietes = await lecteur.fichier("index/exploitants.json");
  const domaines = await domainesServis(m.domaines, etat.donnees.date);
  if (luSocietes.statut !== "ok" && luSocietes.statut !== "absent") indisponible();
  const societes = luSocietes.statut === "ok" ? lireIndexSocietes(luSocietes.donnees) : new Map();
  if (societes === null || domaines === null) indisponible();
  // The English page leads each domain to its English Radiographie when it has one (the « État » perimeter).
  const deLEtat = langue === "en" ? await domainesDeLEtat() : new Set<string>();
  if (deLEtat === "indisponible") indisponible();
  const groupes = groupesDe(domaines, societes);
  const siens = new Set(m.domaines);
  const ouverture = ouvertureDesSites(domaines, groupes, societes, m.nom, langue);
  const mots = {
    categories: d.fiche.zones,
    raisons: d.radiographie.raisonsCourtes,
    neRepondPas: d.territoires.neRepondPas,
  };
  return (
    <Coque
      langue={langue}
      entete={{
        titre: titreOnglet(t.ongletPage(m.nom, nomUsuel(m.nom))),
        description: descriptionDuMinistere(nomUsuel(m.nom), domaines, groupes, langue),
        adresse: `/ministeres/${m.slug}`,
        partage: "ministere",
      }}
    >
      <TetePage
        langue={langue}
        miettes={[
          { nom: d.coque.navigation.ministeres, chemin: chemin(langue, "/ministeres") },
          { nom: m.nom, chemin: chemin(langue, `/ministeres/${m.slug}`), francais: true },
        ]}
        // The crumb of the ministries says it of a ministry already.
        nature={estUnMinistere(m.nom) ? undefined : t.surtitreService}
        // The ministry's official name stays in French on the English page: said so to screen readers (RGAA 8.7).
        titre={
          <TitrePage longue mesure={m.nom} lang={langueDesDonnees(langue)}>
            {m.nom}
          </TitrePage>
        }
        // A short descriptive translation, never an official name (F.15).
        precision={
          langue === "en" && traductionMinistere(m.nom) !== null ? (
            <p className="releve-note">{t.traduction(traductionMinistere(m.nom) ?? "")}</p>
          ) : null
        }
        cartouche={<Cartouche cases={ouverture.cases} />}
        phrases={ouverture.phrases}
        note={d.reponses.siegeRetenu}
      >
        <DernierChangement duGroupe={(x) => siens.has(x)} societes={societes} langue={langue} />
        <p className="rangee-liens">
          <Lien href={adresseComparer(langue, m.slug)}>{t.comparer.lienDepuis}</Lien>
        </p>
      </TetePage>
      <section className="releve" aria-labelledby="titre-repartition">
        <h2 id="titre-repartition">{t.repartition}</h2>
        <p>{t.domaines(domaines.length, nombre(domaines.length))}</p>
        <Paires
          lignes={parCategorie(domaines).map(([c, n]) => ({
            cle: c,
            nom: libelleLigne(c, mots),
            valeur: nombre(n),
            horsUE: n > 0 && estHorsUE(c),
          }))}
        />
        <p className="releve-note">{t.repartitionNote}</p>
      </section>
      {domaines.length === 0 ? null : (
        <section className="releve" aria-labelledby="titre-serveurs">
          <h2 id="titre-serveurs">{t.serveurs.titre}</h2>
          <Serveurs
            total={domaines.length}
            groupes={groupes}
            societes={societes}
            titre="titre-serveurs"
            langue={langue}
          />
        </section>
      )}
      <section className="releve" aria-labelledby="titre-groupes">
        <h2 id="titre-groupes">{t.groupes}</h2>
        <div className="groupes">
          {groupes.map((g) => {
            const societe = g.societe === null ? undefined : societes.get(g.societe);
            // The seat shown is the parent's when it is the farther one: the parent is then named beside it.
            const mereAilleurs =
              societe === undefined || societe.paysRetenu === null || societe.paysRetenu === societe.pays
                ? undefined
                : societe.maillons.at(-1)?.nom;
            return (
              <div key={g.societe ?? "aucune"}>
                <h3>
                  {g.societe === null ? (
                    t[g.muets === true ? "sansReponse" : "sansSociete"]
                  ) : (
                    <Lien href={chemin(langue, `/societes/${g.societe}`)}>{nomAffiche(g.nom ?? "", langue)}</Lien>
                  )}
                </h3>
                <p>{t.domaines(g.domaines.length, nombre(g.domaines.length))}</p>
                {societe === undefined ? null : (
                  <p className="releve-note">
                    {t.serveurs.colonnes.siege}
                    {d.fiche.deuxPoints}
                    <Siege siege={siegeDeSociete(societe, langue)} />
                    {mereAilleurs === undefined ? null : t.parSaMere(nomAffiche(mereAilleurs, langue))}
                  </p>
                )}
                <ul className="liste-domaines">
                  {g.domaines.map((x) => (
                    <li key={x}>
                      <LienDuSite lien={lienRadiographie(langue, x, deLEtat)} className="valeur">
                        <Valeur texte={x} />
                      </LienDuSite>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
        <p className="releve-note">{t.source}</p>
      </section>
      {etat.statut === "ok" ? (
        <Citer
          titre={t.titrePage(m.nom)}
          chemin={chemin(langue, `/ministeres/${slug}`)}
          date={etat.donnees.date}
          langue={langue}
        />
      ) : null}
    </Coque>
  );
}
