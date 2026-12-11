import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { Serveurs } from "@/components/ministeres/Serveurs";
import { Citer } from "@/components/texte/Citer";
import { langueDesDonnees } from "@/components/texte/Francais";
import { traductionMinistere } from "@/lib/i18n/ministeres-en";
import { LienDuSite } from "@/components/texte/LienDuSite";
import { Valeur } from "@/components/texte/Valeur";
import { adressePropre, exigerAdressePropre } from "@/lib/adresse-propre";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { domainesServis, estSlug, ministereDe } from "@/lib/donnees/ministere-lecture";
import { estUnMinistere, groupesDe, libelleLigne, parCategorie } from "@/lib/donnees/ministeres";
import { domainesDeLEtat } from "@/lib/donnees/perimetre";
import { lireIndexSocietes, nomPays } from "@/lib/donnees/radiographie";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { lienRadiographie } from "@/lib/liens";
import { alternatesDe, partageDe } from "@/lib/referencement";
import { titreOnglet } from "@/lib/titre-onglet";
import type { PropsPageA, PropsRouteA } from "./proprietes";
import { MarqueDeTitre } from "@/components/coque/Logo";
import { classeDeTitre } from "@/lib/titre";

export async function metadonneesMinistere(
  langue: Langue,
  { params, searchParams }: PropsRouteA<"slug">,
): Promise<Metadata> {
  const d = dictionnaire(langue);
  const t = d.ministeres;
  const { slug } = await params;
  // An address that is not clean answers a 308 (the page, G.9): nothing is read for it.
  if (!estSlug(slug) || !adressePropre(chemin(langue, `/ministeres/${slug}`), await searchParams).propre) return {};
  const etat = await lecteur.etat();
  if (etat.statut !== "ok") return {};
  const m = await ministereDe(slug);
  return m === null || m === "indisponible"
    ? {}
    : {
        title: titreOnglet(t.ongletPage(m.nom), langue),
        description: t.descriptionPage(m.nom),
        alternates: alternatesDe(langue, `/ministeres/${slug}`),
        openGraph: partageDe("ministere", d.meta.titre(titreOnglet(t.ongletPage(m.nom), langue)), t.descriptionPage(m.nom), langue),
      };
}

// A ministry's page (D.2, R8): its domains, how many fall in each category of seat, and the domains grouped by the
// company that serves them, each leading to its Radiographie (in English, to the French one beyond the « État »
// perimeter: plan K). First version: each domain's records are read (cached); a per-ministry index will lighten it
// (D.4). Behind a closed door, no data is read: « not found ».
export async function PageMinistere({ langue, params, searchParams }: PropsPageA<"slug">) {
  const d = dictionnaire(langue);
  const t = d.ministeres;
  const { nombre } = formats(langue);
  const { slug } = await params;
  if (!estSlug(slug)) notFound();
  await exigerAdressePropre(chemin(langue, `/ministeres/${slug}`), searchParams);
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  if (etat.statut !== "ok") indisponible();
  const m = await ministereDe(slug);
  if (m === "indisponible") indisponible();
  if (m === null) notFound();
  // A record that cannot be read is an error, never « non déterminé » kept by the CDN (lib/donnees/ministere-lecture.ts).
  const luSocietes = await lecteur.fichier("index/exploitants.json");
  const domaines = await domainesServis(m, etat.donnees.date);
  if (luSocietes.statut !== "ok" && luSocietes.statut !== "absent") indisponible();
  const societes = luSocietes.statut === "ok" ? lireIndexSocietes(luSocietes.donnees) : new Map();
  if (societes === null || domaines === null) indisponible();
  // The English page leads each domain to its English Radiographie when it has one (the « État » perimeter).
  const deLEtat = langue === "en" ? await domainesDeLEtat() : new Set<string>();
  if (deLEtat === "indisponible") indisponible();
  const groupes = groupesDe(domaines, societes);
  const mots = {
    categories: d.radiographie.categories,
    raisons: d.radiographie.raisonsCourtes,
    neRepondPas: d.territoires.neRepondPas,
  };
  return (
    <Coque langue={langue} traduction={`/ministeres/${m.slug}`}>
      <FilAriane
        langue={langue}
        miettes={[
          { nom: d.coque.navigation.ministeres, chemin: chemin(langue, "/ministeres") },
          { nom: m.nom, chemin: chemin(langue, `/ministeres/${m.slug}`), francais: true },
        ]}
      />
      <p className="etiquette-capitales">{estUnMinistere(m.nom) ? t.surtitre : t.surtitreService}</p>
      {/* The ministry's official name stays in French on the English page: said so to screen readers (RGAA 8.7). */}
      <h1 className={`titre-page titre-marque${classeDeTitre(m.nom)}`} lang={langueDesDonnees(langue)}>
        <MarqueDeTitre />
        {m.nom}
      </h1>
      {/* A short descriptive translation, never an official name (F.15). */}
      {langue === "en" && traductionMinistere(m.nom) !== null ? (
        <p className="releve-note">{t.traduction(traductionMinistere(m.nom) ?? "")}</p>
      ) : null}
      <p className="releve-note">
        <Link href={chemin(langue, `/ministeres/comparer?a=${m.slug}`)} prefetch={false}>
          {t.comparer.lienDepuis}
        </Link>
      </p>
      <section className="releve" aria-labelledby="titre-repartition">
        <h2 id="titre-repartition">{t.repartition}</h2>
        <p>{t.domaines(domaines.length, nombre(domaines.length))}</p>
        <ul className="couche-liste">
          {parCategorie(domaines).map(([c, n]) => (
            <li key={c} className={c === "hors d'Europe" || c === "Europe hors UE" ? "hors-ue" : undefined}>
              {t.ligne(libelleLigne(c, mots), nombre(n))}
            </li>
          ))}
        </ul>
        <p className="releve-note">{t.repartitionNote}</p>
      </section>
      {domaines.length === 0 ? null : (
        <section className="releve" aria-labelledby="titre-serveurs">
          <h2 id="titre-serveurs">{t.serveurs.titre}</h2>
          <Serveurs domaines={domaines} groupes={groupes} langue={langue} />
        </section>
      )}
      <section className="releve" aria-labelledby="titre-groupes">
        <h2 id="titre-groupes">{t.groupes}</h2>
        {groupes.map((g) => (
          <div key={g.societe ?? "aucune"} className="groupe-ministere">
            <h3>
              {g.societe === null ? (
                t.sansSociete
              ) : (
                <Link href={chemin(langue, `/societes/${g.societe}`)} prefetch={false}>
                  {g.nom}
                </Link>
              )}
            </h3>
            {g.societe === null ? null : (
              <p className="releve-note">
                {g.categorie !== "non déterminé" && societes.get(g.societe)?.paysRetenu != null
                  ? d.radiographie.pays.valeur(
                      nomPays(societes.get(g.societe)?.paysRetenu ?? null, langue) ??
                        d.radiographie.categories[g.categorie],
                      d.radiographie.categories[g.categorie],
                    )
                  : d.societes.siegeSansMere(
                      g.categorie === "non déterminé"
                        ? (nomPays(societes.get(g.societe)?.pays ?? null, langue) ?? d.radiographie.nonDetermine)
                        : d.societes.siegeCourt(
                            nomPays(societes.get(g.societe)?.pays ?? null, langue) ??
                              d.radiographie.categories[g.categorie],
                            d.radiographie.categories[g.categorie],
                          ),
                    )}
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
        ))}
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
