import { notFound, permanentRedirect, redirect } from "next/navigation";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { FiltreListe } from "@/components/societes/FiltreListe";
import { Citer } from "@/components/texte/Citer";
import { DernierMouvement } from "@/components/texte/DernierChangement";
import { AvecValeurFrancaise, langueDesDonnees } from "@/components/texte/Francais";
import { Lien } from "@/components/texte/Lien";
import { LienDuSite } from "@/components/texte/LienDuSite";
import { Paires } from "@/components/texte/Paires";
import { Valeur } from "@/components/texte/Valeur";
import { societeALIndex } from "@/lib/a-l-index";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { lireMinisteres } from "@/lib/donnees/ministeres";
import { natureDe } from "@/lib/donnees/nature";
import { siegeHorsUE, slugDuCode } from "@/lib/donnees/pays";
import { domainesDeLEtat } from "@/lib/donnees/perimetre";
import { descriptionDeLaSociete, type NombresServis, phrasesDeLaSociete } from "@/lib/donnees/phrases";
import { type IndexSocietes, lireIndexSocietes, nomPays } from "@/lib/donnees/radiographie";
import {
  aDesVues,
  adresseSociete,
  estCleSociete,
  filtreDe,
  type FiltrePerimetre,
  filtrerPerimetre,
  lireDomainesSociete,
  numeroDePage,
  PAR_PAGE,
  pageDe,
  parMinistere,
} from "@/lib/donnees/societes";
import { REMPLACEES } from "@/lib/donnees/societes-remplacees";
import type { EnTeteDePage } from "@/lib/entete";
import { phraseDeControle } from "@/lib/i18n/controles";
import { controleDetailEn } from "@/lib/i18n/controles-detail";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { dansLePays } from "@/lib/i18n/lieux";
import { TITRE_MAX } from "@/lib/i18n/navigateur-entete";
import { nomAffiche, nomDOnglet } from "@/lib/i18n/noms";
import { lienRadiographie } from "@/lib/liens";
import { titreOnglet } from "@/lib/titre-onglet";
import type { PropsPageStatique } from "./proprietes";
import { TitrePage } from "@/components/coque/TitrePage";
import { Texte } from "@/components/texte/Texte";

/**
 * What a company's page says of itself in its <head>: `valeurs` are its view of the list and its page (REGLES_SOCIETE).
 * The engines are offered the companies that count (lib/a-l-index.ts, docs/referencement.md).
 */
export function enTeteDeSociete(
  langue: Langue,
  cle: string,
  societes: IndexSocietes,
  servis: NombresServis,
  valeurs: Readonly<Record<string, string>>,
): EnTeteDePage {
  const t = dictionnaire(langue).societes;
  const s = societes.get(cle);
  const nom = nomDOnglet(s?.nom ?? cle, langue, TITRE_MAX);
  const onglets = t.ongletPage(nom);
  // A public body or a foundation that controls a company is no « parent company »: the tab does not announce one.
  const aUneMere = s !== undefined && s.mere !== null && s.mere !== cle && natureDe(s.controle) === null;
  // A page of the list past the first is its own canonical address, with its number in its title, and stays out of the
  // engines' index while they follow its links to the radiographies: one page per company is offered to a search
  // (docs/referencement.md; the walk of the real day found the first page's title on each of them).
  // A view of the list (the « État » perimeter's domains, or the others) is never indexed, and the links that lead to it
  // are not followed (rel="nofollow" in the page): its address leads to the whole list's first page as canonical (F.5),
  // and its title says which view it is.
  const filtre = filtreDe(valeurs);
  const p = filtre !== "tout" ? 1 : numeroDePage(servis.domaines, Number(valeurs.page ?? "1"));
  const pages = Math.max(1, Math.ceil(servis.domaines / PAR_PAGE));
  return {
    titre:
      filtre !== "tout"
        ? t.titrePageVue(nom, filtre)
        : p === 1
          ? titreOnglet(aUneMere ? [...t.ongletAvecMere(nom), ...onglets] : onglets)
          : t.titrePageSuite(nom, p, pages),
    description: descriptionDeLaSociete(cle, societes, servis, langue),
    adresse: adresseSociete(cle, p),
    partage: "societe",
    horsIndex: p !== 1 || filtre !== "tout" || !societeALIndex(servis),
  };
}

// A company's page (D.2, R9): its country, who owns whom up to its ultimate parent, who controls the top of its chain,
// and the registered domains it serves that day (200 a page), each leading to its Radiographie (in English, to the
// French one beyond the « État » perimeter: plan K). Behind a closed door, no data is read: the page answers « not
// found ».
export async function PageSociete({ langue, params }: PropsPageStatique<"cle">) {
  const { cle } = await params;
  if (!estCleSociete(cle)) notFound();
  return rendreSociete({ langue, cle, valeurs: {}, preparee: true });
}

/**
 * A company's page, the key checked and the address clean: `valeurs` are its view of the list and its page. Prepared at
 * build, it also says the last day a domain came to it or left it (it reads the last days of the journal).
 */
export async function rendreSociete({
  langue,
  cle,
  valeurs,
  preparee = false,
}: {
  langue: Langue;
  cle: string;
  valeurs: Readonly<Record<string, string>>;
  preparee?: boolean;
}) {
  const d = dictionnaire(langue);
  const t = d.societes;
  const { nombre, dateDite } = formats(langue);
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  if (etat.statut !== "ok") indisponible();
  // The « État » perimeter's domains of the day (index/domaines.json) are read with the two other files, and this page
  // never depends on them: without them (not published, unreadable, past the reader's ceiling), it is rendered without
  // its views and its ministries, and, in English, leads every domain to its French Radiographie. Their cost is bounded:
  // the file is 1.5 MB (the day of 02/12/2026) under the reader's ceiling of 2 MiB (lib/donnees/lecture.ts: past it,
  // the read says « indisponible », which this page absorbs), read once per checksum by the data cache.
  const [luIndex, luDomaines, luEtat] = await Promise.all([
    lecteur.fichier("index/exploitants.json"),
    lecteur.fichier(`index/exploitants/${cle}.json`),
    domainesDeLEtat(),
  ]);
  const index = luIndex.statut === "ok" ? lireIndexSocietes(luIndex.donnees) : null;
  const s = index?.get(cle);
  if (index !== null && s === undefined) {
    const suite = REMPLACEES.get(cle);
    if (suite !== undefined && index.has(suite)) permanentRedirect(chemin(langue, adresseSociete(suite, 1)));
    notFound();
  }
  const domaines = luDomaines.statut === "ok" ? lireDomainesSociete(luDomaines.donnees, cle) : null;
  if (index === null || s === undefined || domaines === null) indisponible();
  const nom = nomAffiche(s.nom, langue);
  // The published statement is the one of the chain's head: a subsidiary's detail names it.
  const tete = s.mere === cle ? undefined : s.maillons.find((m) => m.cle === s.mere)?.nom;
  // On an English page the statement is said in English when it has been translated (F.3); else it stays the data's French.
  const detailEn = langue === "en" && s.controle !== null ? controleDetailEn(s.mere ?? cle, s.controle) : null;
  const deLEtat: ReadonlySet<string> = luEtat === "indisponible" ? new Set<string>() : luEtat;
  const deLEtatServis = domaines.filter((x) => deLEtat.has(x));
  const nombreEtat = deLEtatServis.length;
  const servis: NombresServis = { domaines: s.domaines, etat: luEtat === "indisponible" ? null : nombreEtat };
  const vues = aDesVues(domaines.length, nombreEtat);
  const filtre = filtreDe(valeurs);
  // A view that holds nothing (no « État » domain, or all of them): the address without a view. A 307, never a 308:
  // tomorrow's list may give that company an « État » domain, and a search engine reads a 308 as final (trap 94).
  if (filtre !== "tout" && !vues) redirect(chemin(langue, adresseSociete(cle, 1)));
  const retenues = filtrerPerimetre(domaines, deLEtat, filtre);
  const demandee = Number(valeurs.page ?? "1");
  const p = pageDe(retenues, demandee);
  // A page past the end of the day's list: its first page, at its own address (G.9). A 307, not a 308: tomorrow's list
  // may have that page, and a search engine reads a 308 as final (trap 94).
  if (p.page !== demandee) redirect(chemin(langue, adresseSociete(cle, p.page, filtre)));
  // The ministries that the « État » perimeter's domains served here are linked to (F.5): read only when there are some.
  const luMinisteres = nombreEtat > 0 ? await lecteur.fichier("index/ministeres.json") : null;
  const ministeres = luMinisteres?.statut === "ok" ? lireMinisteres(luMinisteres.donnees) : null;
  const parMinisteres = ministeres === null ? null : parMinistere(deLEtatServis, ministeres);
  // The views of the list, in the order of their links; the current one is no link.
  const choix: readonly { valeur: FiltrePerimetre; libelle: string }[] = [
    { valeur: "tout", libelle: t.filtre.tout(nombre(domaines.length)) },
    { valeur: "etat", libelle: t.filtre.etat(nombre(nombreEtat)) },
    { valeur: "autres", libelle: t.filtre.autres(nombre(domaines.length - nombreEtat)) },
  ];
  // The addresses of a view are pages to follow, never to index: the engines are told not to follow them (a page of
  // the whole list is followed as before).
  const relVue = filtre === "tout" ? undefined : "nofollow";
  // The accent arc of the logo: a headquarters outside the European Union, its own or its parent's (said in words under
  // the title). Its own is enough, even when its parent was not found.
  const horsUE = siegeHorsUE(s);
  // A public body, an association or a foundation at the head of its own chain: what it is, in place of « no parent ».
  const nature = s.mere === cle ? natureDe(s.controle) : null;
  const controle = s.controle === null ? null : phraseDeControle(cle, s, langue);
  // The country of its retained headquarters has a page: the other operators of the same country are there.
  const pays = s.paysRetenu === null ? null : slugDuCode(s.paysRetenu);
  const ou = dansLePays(s.paysRetenu, langue);
  return (
    <Coque
      langue={langue}
      entete={enTeteDeSociete(langue, cle, index, servis, valeurs)}
      traduction={adresseSociete(cle, p.page, filtre)}
    >
      <FilAriane
        langue={langue}
        miettes={[
          { nom: d.coque.navigation.societes, chemin: chemin(langue, "/societes") },
          { nom, chemin: chemin(langue, `/societes/${cle}`) },
        ]}
      />
      <p className="etiquette-capitales">{t.surtitre}</p>
      <TitrePage mesure={nom} horsUE={horsUE}>
        {nom}
      </TitrePage>
      {horsUE ? <p className="marque-fil hors-ue">{d.coque.filExploitantHorsUE}</p> : null}
      <p className="chapo">
        <Texte texte={phrasesDeLaSociete(cle, index, servis, langue).join(" ")} />
      </p>
      {preparee ? <DernierMouvement duGroupe={(x) => x === cle} seul langue={langue} /> : null}
      <section className="releve" aria-labelledby="titre-chaine">
        <h2 id="titre-chaine">{t.chaine}</h2>
        <p>{t.pays(nomPays(s.pays, langue) ?? s.pays)}</p>
        {s.mere === null ? (
          <>
            <p>{t.mereInconnue}</p>
            {s.mereCherchee === null ? null : <p className="releve-note">{t.mereCherchee(dateDite(s.mereCherchee))}</p>}
          </>
        ) : s.mere === cle ? (
          <p>{nature === null ? t.sommet : d.reponses.societe.organisme(d.reponses.natures[nature], null)}</p>
        ) : s.maillons.length === 0 ? (
          <p>{t.chaineNonPubliee}</p>
        ) : (
          <ol className="chaine">
            {s.maillons.map((m) => (
              <li key={m.cle}>
                {index.has(m.cle) ? (
                  <Lien href={chemin(langue, `/societes/${m.cle}`)}>{nomAffiche(m.nom, langue)}</Lien>
                ) : (
                  <span>{nomAffiche(m.nom, langue)}</span>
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
            {pays === null || ou === null ? null : (
              <p className="releve-note">
                <Lien href={chemin(langue, `/pays/${pays}`)}>{t.versPays(ou)}</Lien>
              </p>
            )}
          </>
        )}
        {s.controle === null ? null : (
          <>
            {controle === null ? null : (
              <p>
                <Texte texte={controle} />
              </p>
            )}
            <details className="releve-note">
              <summary>{t.controleDetail}</summary>
              <p>
                {detailEn !== null ? (
                  tete ? (
                    t.controleDe(tete, detailEn)
                  ) : (
                    t.controle(detailEn)
                  )
                ) : (
                  <AvecValeurFrancaise
                    langue={langue}
                    phrase={tete ? (texte: string) => t.controleDe(tete, texte) : t.controle}
                    valeur={s.controle}
                  />
                )}
              </p>
            </details>
          </>
        )}
        <p className="releve-note">
          {t.source.avant}
          <Lien href={chemin(langue, "/methode")}>{t.source.lien}</Lien>
          {t.source.apres}
        </p>
      </section>
      {/* The ministries of the « État » perimeter's domains served here, before the long list (F.5): all those that the
          Référentiel links to them, in alphabetical order like the list of the ministries, never a ranking, and the
          domains it links to none, said, so that the block is never read as a whole split. */}
      {parMinisteres === null || parMinisteres.ministeres.length === 0 ? null : (
        <section className="releve" aria-labelledby="titre-ministeres">
          <h2 id="titre-ministeres">{t.parMinistere.titre}</h2>
          <p className="releve-note">{t.parMinistere.note}</p>
          <Paires
            lignes={parMinisteres.ministeres.map(({ ministere, nombre: n }) => ({
              cle: ministere.id,
              nom: (
                <Lien href={chemin(langue, `/ministeres/${ministere.slug}`)} lang={langueDesDonnees(langue)}>
                  {ministere.nom}
                </Lien>
              ),
              valeur: nombre(n),
            }))}
          />
          {parMinisteres.sansRattachement === 0 ? null : (
            <p className="releve-note">
              {t.parMinistere.sansRattachement(
                parMinisteres.sansRattachement,
                nombre(parMinisteres.sansRattachement),
                nombre(parMinisteres.total),
              )}
            </p>
          )}
        </section>
      )}
      <section className="releve" aria-labelledby="titre-domaines">
        <h2 id="titre-domaines">{t.listeDomaines}</h2>
        <p>{t.domaines(retenues.length, nombre(retenues.length))}</p>
        <p className="releve-note">{t.base}</p>
        {/* The views of a long list (F.5): every domain, those of the « État » perimeter, the others. A view is the page's own
            address, to share; choosing one is a move inside the app that keeps the page where it is. */}
        {vues ? (
          <nav className="filtres-perimetre" aria-label={t.filtre.titre}>
            <ul>
              {choix.map(({ valeur, libelle }) => (
                <li key={valeur}>
                  {valeur === filtre ? (
                    <span aria-current="page">{libelle}</span>
                  ) : (
                    <Lien
                      href={chemin(langue, adresseSociete(cle, 1, valeur))}
                      defiler={false}
                      rel={valeur === "tout" ? undefined : "nofollow"}
                    >
                      {libelle}
                    </Lien>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
        {p.elements.length > 20 ? (
          <FiltreListe key={`${filtre}-${p.page}`} liste="liste-domaines" langue={langue} />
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
              <Lien href={chemin(langue, adresseSociete(cle, p.page - 1, filtre))} rel={relVue}>
                {t.precedente}
              </Lien>
            ) : null}
            <span>{t.page(p.page, p.pages)}</span>
            {p.page < p.pages ? (
              <Lien href={chemin(langue, adresseSociete(cle, p.page + 1, filtre))} rel={relVue}>
                {t.suivante}
              </Lien>
            ) : null}
          </nav>
        ) : null}
      </section>
      {etat.statut === "ok" ? (
        <Citer
          titre={t.titrePage(nom)}
          chemin={chemin(langue, `/societes/${cle}`)}
          date={etat.donnees.date}
          langue={langue}
        />
      ) : null}
    </Coque>
  );
}
