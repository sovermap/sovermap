import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { Citer } from "@/components/texte/Citer";
import { AvecValeurFrancaise, langueDesDonnees } from "@/components/texte/Francais";
import { LienDuSite } from "@/components/texte/LienDuSite";
import { Valeur } from "@/components/texte/Valeur";
import { adressePropre, exigerAdressePropre, type Regles } from "@/lib/adresse-propre";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { domainesDeLEtat } from "@/lib/donnees/perimetre";
import { lireIndexSocietes, nomPays, sourcesDe } from "@/lib/donnees/radiographie";
import { FiltreListe } from "@/components/societes/FiltreListe";
import { lireMinisteres } from "@/lib/donnees/ministeres";
import {
  estCleSociete,
  filtrerPerimetre,
  type FiltrePerimetre,
  lireDomainesSociete,
  numeroDePage,
  PAR_PAGE,
  pageDe,
  parMinistere,
} from "@/lib/donnees/societes";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { lienRadiographie } from "@/lib/liens";
import { alternatesDe, partageDe, robotsDe } from "@/lib/referencement";
import type { PropsPageA, PropsRouteA } from "./proprietes";

/**
 * The keys of a company's address, in this order (G.9): the view of its list (the « État » perimeter's domains, or the
 * others; every domain has no key), then the page of the list past the first, written as a number.
 */
const REGLES: Regles = {
  perimetre: (valeur) => (valeur === "etat" || valeur === "autres" ? valeur : null),
  page: (valeur) => (/^[1-9]\d{0,5}$/.test(valeur) && valeur !== "1" ? valeur : null),
};

/** A page of the list by its own French address: the first page of every domain has no query. */
function adressePage(cle: string, page: number, filtre: FiltrePerimetre = "tout"): string {
  const requete = new URLSearchParams();
  if (filtre !== "tout") requete.append("perimetre", filtre);
  if (page !== 1) requete.append("page", String(page));
  return requete.size === 0 ? `/societes/${cle}` : `/societes/${cle}?${requete.toString()}`;
}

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
  // A view of the list (the « État » perimeter's domains, or the others) is a page to follow, never to index: its
  // address leads to the whole list's first page as canonical (F.5).
  const vue = valeurs.perimetre !== undefined;
  const p = vue ? 1 : numeroDePage(s.domaines, Number(valeurs.page ?? "1"));
  const pages = Math.max(1, Math.ceil(s.domaines / PAR_PAGE));
  const titre = p === 1 ? t.titrePage(s.nom) : t.titrePageSuite(s.nom, p, pages);
  return {
    title: titre,
    description: t.descriptionPage(s.nom),
    alternates: alternatesDe(langue, adressePage(cle, p)),
    robots: robotsDe(p === 1 && !vue),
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
  // The domains of the « État » perimeter of the day: the views of the list (F.5), and, in English, the domains that
  // have an English Radiographie.
  const deLEtat = await domainesDeLEtat();
  if (deLEtat === "indisponible") indisponible();
  const filtre: FiltrePerimetre =
    valeurs.perimetre === "etat" || valeurs.perimetre === "autres" ? valeurs.perimetre : "tout";
  const nombreEtat = domaines.filter((x) => deLEtat.has(x)).length;
  const retenues = filtrerPerimetre(domaines, deLEtat, filtre);
  const demandee = Number(valeurs.page ?? "1");
  const p = pageDe(retenues, demandee);
  // A page past the end of the day's list: its first page, at its own address (G.9). A 307, not a 308: tomorrow's list
  // may have that page, and a search engine reads a 308 as final (the reviews of PR 9; trap 94).
  if (p.page !== demandee) redirect(chemin(langue, adressePage(cle, p.page, filtre)));
  // The ministries that the State's domains served by this company are linked to (F.5): read only when there are some.
  const luMinisteres = nombreEtat > 0 ? await lecteur.fichier("index/ministeres.json") : null;
  const ministeres = luMinisteres?.statut === "ok" ? lireMinisteres(luMinisteres.donnees) : null;
  const parMinisteres =
    ministeres === null
      ? []
      : parMinistere(
          domaines.filter((x) => deLEtat.has(x)),
          ministeres,
        );
  const sources = sourcesDe(etat.donnees);
  return (
    <Coque langue={langue} traduction={adressePage(cle, p.page, filtre)}>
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
        {/* The views of a long list (F.5): every domain, those of the « État » perimeter, the others. */}
        {nombreEtat === 0 || nombreEtat === domaines.length ? null : (
          <nav className="filtres-perimetre" aria-label={t.filtre.titre}>
            {(
              [
                ["tout", t.filtre.tout(nombre(domaines.length)), domaines.length],
                ["etat", t.filtre.etat(nombre(nombreEtat)), nombreEtat],
                ["autres", t.filtre.autres(nombre(domaines.length - nombreEtat)), domaines.length - nombreEtat],
              ] as const
            ).map(([valeur, libelle]) =>
              valeur === filtre ? (
                <span key={valeur} aria-current="true">
                  {libelle}
                </span>
              ) : (
                <Link key={valeur} href={chemin(langue, adressePage(cle, 1, valeur))} prefetch={false}>
                  {libelle}
                </Link>
              ),
            )}
          </nav>
        )}
        {p.elements.length > 20 ? (
          <FiltreListe liste="liste-domaines" libelle={t.filtre.cherche} aide={t.filtre.aide} />
        ) : null}
        <ul className="liste-domaines" id="liste-domaines">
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
              <Link href={chemin(langue, adressePage(cle, p.page - 1, filtre))} prefetch={false}>
                {t.precedente}
              </Link>
            ) : null}
            <span>{t.page(p.page, p.pages)}</span>
            {p.page < p.pages ? (
              <Link href={chemin(langue, adressePage(cle, p.page + 1, filtre))} prefetch={false}>
                {t.suivante}
              </Link>
            ) : null}
          </nav>
        ) : null}
      </section>
      {parMinisteres.length === 0 ? null : (
        <section className="releve" aria-labelledby="titre-ministeres">
          <h2 id="titre-ministeres">{t.parMinistere.titre}</h2>
          <p className="releve-note">{t.parMinistere.note(nombre(nombreEtat))}</p>
          <ul className="liste-releve">
            {parMinisteres.map(({ ministere, nombre: n }) => (
              <li key={ministere.id}>
                <Link
                  href={chemin(langue, `/ministeres/${ministere.slug}`)}
                  prefetch={false}
                  lang={langueDesDonnees(langue)}
                >
                  {ministere.nom}
                </Link>{" "}
                <span className="valeur">{nombre(n)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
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
