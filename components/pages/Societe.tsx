import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { Citer } from "@/components/texte/Citer";
import { AvecValeurFrancaise } from "@/components/texte/Francais";
import { LienDuSite } from "@/components/texte/LienDuSite";
import { Valeur } from "@/components/texte/Valeur";
import { adressePropre, exigerAdressePropre, type Regles } from "@/lib/adresse-propre";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { domainesDeLEtat } from "@/lib/donnees/perimetre";
import { lireIndexSocietes, nomPays, sourcesDe } from "@/lib/donnees/radiographie";
import { estCleSociete, lireDomainesSociete, numeroDePage, PAR_PAGE, pageDe } from "@/lib/donnees/societes";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { lienRadiographie } from "@/lib/liens";
import { alternatesDe, partageDe, robotsDe } from "@/lib/referencement";
import type { PropsPageA, PropsRouteA } from "./proprietes";

/** The one key of a company's address: the page of its list past the first, written as a number (G.9). */
const REGLES: Regles = { page: (valeur) => (/^[1-9]\d{0,5}$/.test(valeur) && valeur !== "1" ? valeur : null) };

/** A page of the list by its own French address: the first has no query. */
const adressePage = (cle: string, page: number) => (page === 1 ? `/societes/${cle}` : `/societes/${cle}?page=${page}`);

export async function metadonneesSociete(
  langue: Langue,
  { params, searchParams }: PropsRouteA<"cle">,
): Promise<Metadata> {
  const d = dictionnaire(langue);
  const t = d.societes;
  const { cle } = await params;
  // An address that is not clean answers a 308 (the page, G.9): nothing is read for it.
  if (!estCleSociete(cle)) return {};
  const { propre, valeurs } = adressePropre(chemin(langue, `/societes/${cle}`), await searchParams, REGLES);
  if (!propre) return {};
  // The name comes from the day's index; the metadata never reads data behind a closed door (the page answers 404).
  const etat = await lecteur.etat();
  if (etat.statut !== "ok") return {};
  const lu = await lecteur.fichier("index/exploitants.json");
  const s = lu.statut === "ok" ? lireIndexSocietes(lu.donnees)?.get(cle) : undefined;
  if (s === undefined) return {};
  // A page of the list past the first is its own canonical address, with its number in its title, and stays out of the
  // engines' index while they follow its links to the radiographies: one page per company is offered to a search
  // (docs/referencement.md; the walk of the real day found the first page's title on each of them). A page that is not
  // one answers a 308 (the page).
  const p = numeroDePage(s.domaines, Number(valeurs.page ?? "1"));
  const pages = Math.max(1, Math.ceil(s.domaines / PAR_PAGE));
  const titre = p === 1 ? t.titrePage(s.nom) : t.titrePageSuite(s.nom, p, pages);
  return {
    title: titre,
    description: t.descriptionPage(s.nom),
    alternates: alternatesDe(langue, adressePage(cle, p)),
    robots: robotsDe(p === 1),
    openGraph: partageDe("societe", d.meta.titre(titre), t.descriptionPage(s.nom), langue),
  };
}

// A company's page (D.2, R9): its country, who owns whom up to its ultimate parent, who controls the top of its chain,
// and the registered domains it serves that day (200 a page), each leading to its Radiographie (in English, to the
// French one beyond the « État » perimeter: plan K). Behind a closed door, no data is read: the page answers « not
// found ».
export async function PageSociete({ langue, params, searchParams }: PropsPageA<"cle">) {
  const d = dictionnaire(langue);
  const t = d.societes;
  const { nombre, date } = formats(langue);
  const { cle } = await params;
  if (!estCleSociete(cle)) notFound();
  const valeurs = await exigerAdressePropre(chemin(langue, `/societes/${cle}`), searchParams, REGLES);
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  if (etat.statut !== "ok") indisponible();
  const [luIndex, luDomaines] = await Promise.all([
    lecteur.fichier("index/exploitants.json"),
    lecteur.fichier(`index/exploitants/${cle}.json`),
  ]);
  const index = luIndex.statut === "ok" ? lireIndexSocietes(luIndex.donnees) : null;
  const s = index?.get(cle);
  if (index !== null && s === undefined) notFound();
  const domaines = luDomaines.statut === "ok" ? lireDomainesSociete(luDomaines.donnees, cle) : null;
  if (s === undefined || domaines === null) indisponible();
  const demandee = Number(valeurs.page ?? "1");
  const p = pageDe(domaines, demandee);
  // A page past the end of the day's list: its first page, at its own address (G.9). A 307, not a 308: tomorrow's list
  // may have that page, and a search engine reads a 308 as final (the reviews of PR 9; trap 94).
  if (p.page !== demandee) redirect(chemin(langue, adressePage(cle, p.page)));
  // The English page leads each domain to its English Radiographie when it has one (the « État » perimeter).
  const deLEtat = langue === "en" ? await domainesDeLEtat() : new Set<string>();
  if (deLEtat === "indisponible") indisponible();
  const sources = sourcesDe(etat.donnees);
  return (
    <Coque langue={langue} traduction={adressePage(cle, p.page)}>
      <FilAriane
        langue={langue}
        miettes={[
          { nom: t.miette, chemin: chemin(langue, "/societes") },
          { nom: s.nom, chemin: chemin(langue, `/societes/${cle}`) },
        ]}
      />
      <p className="etiquette-capitales">{t.surtitre}</p>
      <h1 className="titre-page">{s.nom}</h1>
      <section className="releve" aria-labelledby="titre-chaine">
        <h2 id="titre-chaine">{t.chaine}</h2>
        <p>{t.pays(nomPays(s.pays, langue) ?? s.pays)}</p>
        {s.mere === null ? (
          <>
            <p>{t.mereInconnue}</p>
            {s.mereCherchee === null ? null : <p className="releve-note">{t.mereCherchee(date(s.mereCherchee))}</p>}
          </>
        ) : s.mere === cle ? (
          <p>{t.sommet}</p>
        ) : s.maillons.length === 0 ? (
          <p>{t.chaineNonPubliee}</p>
        ) : (
          <ol className="chaine">
            {s.maillons.map((m) => (
              <li key={m.cle}>
                {index?.has(m.cle) ? (
                  <Link href={chemin(langue, `/societes/${m.cle}`)} prefetch={false}>
                    {m.nom}
                  </Link>
                ) : (
                  <span>{m.nom}</span>
                )}
                <span>{nomPays(m.pays, langue) ?? m.pays}</span>
              </li>
            ))}
          </ol>
        )}
        {s.categorie === "non déterminé" ? null : s.paysRetenu === null ? (
          // A seat not established (its parent not found; a company outside Europe by its own seat): its own country and
          // its category, with the parent company said not found: no « retained seat », nothing to explain.
          <p>
            {t.siegeSansMere(
              t.siegeCourt(
                nomPays(s.pays, langue) ?? d.radiographie.categories[s.categorie],
                d.radiographie.categories[s.categorie],
              ),
            )}
          </p>
        ) : (
          <>
            <p>
              {t.siege(
                nomPays(s.paysRetenu, langue) ?? d.radiographie.categories[s.categorie],
                d.radiographie.categories[s.categorie],
              )}
            </p>
            <p className="releve-note">{t.siegeExplication}</p>
          </>
        )}
        {s.controle === null ? null : (
          <p>
            <AvecValeurFrancaise langue={langue} phrase={t.controle} valeur={s.controle} />
          </p>
        )}
        <p className="releve-note">{t.source(sources.referentiels.societes ?? d.radiographie.nonDetermine)}</p>
      </section>
      <section className="releve" aria-labelledby="titre-domaines">
        <h2 id="titre-domaines">{t.listeDomaines}</h2>
        <p>{t.domaines(domaines.length, nombre(domaines.length))}</p>
        <ul className="liste-domaines">
          {p.elements.map((x) => (
            <li key={x}>
              <LienDuSite lien={lienRadiographie(langue, x, deLEtat)} className="valeur">
                <Valeur texte={x} />
              </LienDuSite>
            </li>
          ))}
        </ul>
        {p.pages > 1 ? (
          <nav className="pagination" aria-label={t.pagination}>
            {p.page > 1 ? (
              <Link href={chemin(langue, adressePage(cle, p.page - 1))} prefetch={false}>
                {t.precedente}
              </Link>
            ) : null}
            <span>{t.page(p.page, p.pages)}</span>
            {p.page < p.pages ? (
              <Link href={chemin(langue, adressePage(cle, p.page + 1))} prefetch={false}>
                {t.suivante}
              </Link>
            ) : null}
          </nav>
        ) : null}
      </section>
      {etat.statut === "ok" ? (
        <Citer
          titre={t.titrePage(s.nom)}
          chemin={chemin(langue, `/societes/${cle}`)}
          date={etat.donnees.date}
          langue={langue}
        />
      ) : null}
    </Coque>
  );
}
