import type { ReactNode } from "react";
import { AvecValeurFrancaise, langueDesDonnees } from "@/components/texte/Francais";
import { Lien } from "@/components/texte/Lien";
import { Texte } from "@/components/texte/Texte";
import { Valeur } from "@/components/texte/Valeur";
import { niveauMin, type Raison } from "@/pipeline/types";
import { Chaine, type Etape } from "./Chaine";
import { CoucheLue } from "./CoucheLue";
import { Verifier } from "./Verifier";
import {
  type Categorie,
  estHorsUE,
  type ExploitantVu,
  type HoteVu,
  type Niveau,
  nomPays,
  paysMereQuiClasse,
  type Provenance,
  type Radiographie,
  type SocieteVue,
  type SourcesRadiographie,
} from "@/lib/donnees/radiographie";
import { slugMinistere } from "@/lib/donnees/ministeres";
import { slugDuCode } from "@/lib/donnees/pays";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Dictionnaire, type Langue } from "@/lib/i18n/langue";
import { nomAffiche } from "@/lib/i18n/noms";

export type Mode = "simple" | "expert";

/** The words of a language for the Radiographie, and its names: a country by its code, a category, a level, a date in full. */
function motsDe(langue: Langue) {
  const t = dictionnaire(langue).radiographie;
  return {
    t,
    langue,
    pays: (code: string | null) => (code === null ? t.nonDetermine : (nomPays(code, langue) ?? code)),
    categorie: (c: Categorie) => t.categories[c],
    niveau: (n: Niveau) => t.niveaux[n],
    date: formats(langue).dateDite,
  };
}
type Mots = ReturnType<typeof motsDe>;
const majuscule = (texte: string) => texte.charAt(0).toUpperCase() + texte.slice(1);

/**
 * A layer's verdict, « Niveau : confirmé, hors d'Europe »: when no category is established, the reason in a few words
 * stands for it (« maison mère non trouvée »), and « non déterminé » is never said twice.
 */
function verdictDe(c: { niveau: Niveau; categorie: Categorie; raison: Raison | null }, m: Mots): string {
  const { t } = m;
  const sansCategorie = c.categorie === "non déterminé";
  const categorie = sansCategorie && c.raison !== null ? t.raisonsCourtes[c.raison] : m.categorie(c.categorie);
  return sansCategorie && c.niveau === "non déterminé"
    ? majuscule(categorie)
    : t.liste([t.champ(t.niveau, m.niveau(c.niveau)), categorie]);
}

/** « Pourquoi ? », then why a verdict is « non déterminé »: never a guess; nothing when the verdict is determined. */
function RaisonNote({ raison, m }: { raison: Raison | null; m: Mots }) {
  if (raison === null) return null;
  const { t } = m;
  return (
    <p className="releve-note">
      {t.raisonTitre} {t.raisons[raison]}
    </p>
  );
}

/** A company's name leading to its page (every company of the day's index has one). */
function LienSociete({ cle, langue, children }: { cle: string; langue: Langue; children: ReactNode }) {
  return <Lien href={chemin(langue, `/societes/${cle}`)}>{children}</Lien>;
}

/** A country's name leading to its page, when the countries' table knows it. */
function LienPays({ code, langue, children }: { code: string | null; langue: Langue; children: ReactNode }) {
  const slug = code === null ? null : slugDuCode(code);
  return slug === null ? <>{children}</> : <Lien href={chemin(langue, `/pays/${slug}`)}>{children}</Lien>;
}

/** The distinct companies of a list of operators, in their order. */
const societes = (exploitants: readonly ExploitantVu[]): SocieteVue[] => [
  ...new Map(exploitants.flatMap((e) => (e.societe === null ? [] : [[e.societe.cle, e.societe] as const]))).values(),
];
const societesDesHotes = (hotes: readonly HoteVu[]) => societes(hotes.flatMap((h) => h.exploitants));
/**
 * The dates of each list a name comes from, in their order; the DILA's, which its provenance no longer carries (method
 * 0.2.4), is the day of the file the collection read (`dila`).
 */
function provenances(liste: readonly Provenance[], dila: string | null): Map<Provenance["source"], string[]> {
  const parSource = new Map<Provenance["source"], string[]>();
  for (const p of liste) {
    const date = p.date ?? (p.source === "dila" ? dila : null);
    const dates = parSource.get(p.source) ?? [];
    parSource.set(p.source, date === null || dates.includes(date) ? dates : [...dates, date]);
  }
  return parSource;
}
/** « 23.1.244.0-23.2.9.255 » → « 23.1.244.0 à 23.2.9.255 », which may wrap between its two ends. */
const plage = (brute: string, t: Dictionnaire["radiographie"]) => {
  const [debut, fin] = brute.split("-");
  return debut !== undefined && fin !== undefined ? t.adresses.plage(debut, fin) : brute;
};

/** The class of a level's mark: the same three shapes on every layer. */
const CLASSE_DE_NIVEAU: Readonly<Record<Niveau, string>> = {
  confirmé: "niveau-confirme",
  probable: "niveau-probable",
  "non déterminé": "niveau-inconnu",
};

/** The level that every line of a layer has, said once at the end of its title; null when they differ, or when one has none. */
const niveauCommun = (niveaux: readonly (Niveau | null)[]): Niveau | null => {
  const premier = niveaux[0] ?? null;
  return niveaux.every((n) => n === premier) ? premier : null;
};

/** One numbered layer (DESIGN.md §5): its title and, when published, its level, its value(s), then its source and its date. */
function Couche(props: {
  numero: number;
  titre: string;
  children: ReactNode;
  source: string;
  date: string | null;
  niveau: Niveau | null;
  m: Mots;
  /** Where the source is explained: its words become a link to it. */
  lien?: string;
}) {
  const { t, date, niveau } = props.m;
  return (
    <li className="couche" id={`couche-${props.numero}`}>
      <h3 className="couche-titre">
        <span className="couche-numero">{props.numero}</span>
        <span>{props.titre}</span>
        {/* The level at a glance, at the end of the title; who listens hears « Niveau : » before it. */}
        {props.niveau === null ? null : (
          <span className={`niveau-couche ${CLASSE_DE_NIVEAU[props.niveau]}`}>
            <i className="niveau-pastille" aria-hidden="true" />
            <span className="cache">{t.champ(t.niveau, "")}</span>
            {niveau(props.niveau)}
          </span>
        )}
      </h3>
      <div className="couche-valeur">{props.children}</div>
      <div className="couche-meta">
        <p>
          {props.lien === undefined ? (
            t.champ(t.source, props.source)
          ) : (
            <>
              {t.champ(t.source, "")}
              <Lien href={props.lien}>{props.source}</Lien>
            </>
          )}
        </p>
        {props.date === null ? null : <p>{t.champ(t.date, date(props.date))}</p>}
      </div>
    </li>
  );
}

/** A list of raw values (host names, prefixes), each on its own line, wrapping only where DESIGN.md §6 allows it. */
function Valeurs({ valeurs }: { valeurs: readonly string[] }) {
  return (
    <ul className="couche-liste">
      {valeurs.map((v) => (
        <li key={v} className="valeur">
          <Valeur texte={v} />
        </li>
      ))}
    </ul>
  );
}

/**
 * The companies of the name and email servers, each with its own country; where its parent's country gives the category
 * instead, it is said beside it, so that « France » never reads against « UE hors France ».
 */
function Societes({ liste, m }: { liste: readonly SocieteVue[]; m: Mots }) {
  const { t, pays, langue } = m;
  return liste.length === 0 ? (
    <p>{t.nonDetermine}</p>
  ) : (
    <ul className="couche-liste">
      {liste.map((s) => {
        const societe = t.societe(nomAffiche(s.nom, langue), pays(s.pays));
        const mere = paysMereQuiClasse(s);
        return (
          <li key={s.cle}>
            <Texte texte={mere === null ? societe : t.societeSousMere(societe, mere, pays(mere))} />
          </li>
        );
      })}
    </ul>
  );
}

/** What the web name answered. The DNS codes (NXDOMAIN, SERVFAIL…) are said in the expert mode only (E.2). */
function etatAdresses(r: NonNullable<Radiographie["web"]>, t: Dictionnaire["radiographie"], expert: boolean): string {
  const avecCode = (phrase: string, code: string) => (expert ? `${phrase} (${code})` : phrase);
  switch (r.etat) {
    case "ok":
      return t.adresses.ok;
    case "nxdomain":
      return avecCode(t.adresses.nxdomain, "NXDOMAIN");
    case "nodata":
      return avecCode(t.adresses.nodata, "NODATA");
    case "echec": {
      const par = r.echec?.confirmePar;
      const nom = par && par in t.resolveurs ? t.resolveurs[par as keyof typeof t.resolveurs] : par;
      const phrase = nom ? t.adresses.echecConfirme(nom) : t.adresses.echec;
      return avecCode(phrase, r.echec?.code ?? t.nonDetermine);
    }
    default: {
      const jamais: never = r.etat;
      return jamais;
    }
  }
}

/** The level of the addresses layer: two resolvers that agree confirm it (docs/methode.md §5). */
const niveauAdresses = (r: NonNullable<Radiographie["web"]>): Niveau =>
  r.controle === null ? "probable" : r.controle.accord ? "confirmé" : "non déterminé";

export function VueRadiographie({
  r,
  s,
  dates,
  slugs,
  mode,
  langue,
}: {
  r: Radiographie;
  s: SourcesRadiographie;
  /** The days of the records the layers were read from: the domain's, and its web name's (lecture.ts). */
  dates: { domaine: string; nom: string };
  /** Each ministry's address, by its name, as its page has it (lib/donnees/ministeres.ts). */
  slugs: ReadonlyMap<string, string>;
  mode: Mode;
  langue: Langue;
}) {
  const mots = motsDe(langue);
  const { t, pays, categorie, niveau, date } = mots;
  const web = r.web;
  const expert = mode === "expert";
  const exploitants = web?.exploitants ?? [];
  const lesSocietes = societes(exploitants);
  // What stands above each company, and how well it is proven: the weakest link from the site's address up to it, when the
  // operator's own line says only how well the operator itself is.
  const meres = lesSocietes.map((so) => ({
    so,
    mere: so.mere,
    jusquALaMere: niveauMin(...exploitants.flatMap((e) => (e.societe?.cle === so.cle ? [e.niveau] : []))),
  }));
  const niveauDesExploitants = niveauCommun(exploitants.map((e) => e.niveauSociete));
  const niveauDesMeres = niveauCommun(meres.map(({ mere, jusquALaMere }) => (mere === null ? null : jusquALaMere)));
  // The chain, from the site to the country of a seat (its forms: Chaine.tsx): each company's retained seat, the farther
  // of its own and its ultimate parent's, as the collection published it.
  const paysRetenus = [...new Set(lesSocietes.flatMap((so) => (so.paysRetenu === null ? [] : [pays(so.paysRetenu)])))];
  // The countries of the companies whose parent was not found: shown, never ranked (D.7, method 0.4).
  const paysSansMere = [
    ...new Set(lesSocietes.flatMap((so) => (so.categorie === "non déterminé" ? [pays(so.pays)] : []))),
  ];
  // Two measurements that disagree conclude nothing, and nothing takes the accent.
  const conclue = web !== null && web.niveau !== "non déterminé";
  const etapes: Etape[] = [
    { couche: 1, libelle: t.site, valeur: r.nomWeb, brute: true, horsUE: null },
    {
      couche: 2,
      libelle: t.serveurs.titre,
      valeur: t.liste(societesDesHotes(r.serveurs.hotes).map((x) => nomAffiche(x.nom, langue))) || t.nonDetermine,
      brute: false,
      horsUE: null,
    },
    {
      couche: 4,
      libelle: t.reseau.titre,
      valeur: t.liste([...new Set((web?.reseaux ?? []).map((x) => `AS${x.as}`))]) || t.nonDetermine,
      brute: true,
      horsUE: null,
    },
    {
      couche: 5,
      libelle: t.exploitant.titre,
      valeur: t.liste(lesSocietes.map((x) => nomAffiche(x.nom, langue))) || t.nonDetermine,
      brute: false,
      horsUE: null,
    },
    {
      couche: 6,
      libelle: t.mere.titre,
      valeur:
        t.liste(
          // The operator has just been named: the chain never names it again as its own parent, and leaves the day of a
          // search to the layer.
          meres.map(({ mere }) =>
            mere === null
              ? t.mere.nonTrouvee(null)
              : mere === "sommet"
                ? t.mere.aucune
                : mere.nom === null
                  ? t.mere.nomNonPublie
                  : nomAffiche(mere.nom, langue),
          ),
        ) || t.nonDetermine,
      brute: false,
      horsUE: null,
    },
    {
      couche: 7,
      libelle: t.pays.titre,
      valeur:
        web === null
          ? t.nonDetermine
          : paysRetenus.length > 0
            ? t.pays.valeur(t.liste(paysRetenus), categorie(web.categorie))
            : paysSansMere.length > 0
              ? t.pays.valeurSansMere(t.liste(paysSansMere))
              : categorie(web.categorie),
      brute: false,
      // The collection's verdict: the company that serves the site, or its parent, outside the EU.
      horsUE: conclue ? web.horsUE : null,
    },
  ];
  return (
    <div className="radiographie">
      <nav className="radiographie-modes" aria-label={t.modes.libelle}>
        {/* The page's two clean addresses (G.9): the simple view has no query, any other would answer a 308. */}
        <Lien
          href={chemin(langue, `/radiographie/${r.domaine}`)}
          aria-current={expert ? undefined : "page"}
          defiler={false}
        >
          {t.modes.simple}
        </Lien>
        <Lien
          href={chemin(langue, `/radiographie/${r.domaine}?mode=expert`)}
          rel="nofollow"
          aria-current={expert ? "page" : undefined}
          defiler={false}
        >
          {t.modes.expert}
        </Lien>
      </nav>
      <div className="radiographie-colonnes">
        <section className="radiographie-couches" aria-labelledby="titre-couches">
          <h2 id="titre-couches" className="etiquette-capitales">
            {t.couches}
          </h2>
          {web?.partiel ? <p className="releve-note">{t.partiel}</p> : null}
          <ol className="couches">
            <Couche
              m={mots}
              numero={1}
              titre={t.domaine.titre}
              source={t.listeLongue(
                [...provenances(web?.provenances ?? [], s.dila)].map(([source, dates]) =>
                  t.domaine.copies(t.domaine.provenances[source], dates.map(date)),
                ),
              )}
              date={null}
              niveau={null}
            >
              <p className="valeur">
                <Valeur texte={r.domaine} />
              </p>
              <p>
                {t.avecRaisons(
                  r.perimetre === "État" ? t.domaine.etat : t.domaine.horsEtat,
                  r.raisons.map((x) =>
                    x in t.domaine.raisons ? t.domaine.raisons[x as keyof typeof t.domaine.raisons] : x,
                  ),
                )}
              </p>
              {r.ministeres.length > 0 ? (
                <ul className="couche-liste">
                  {r.ministeres.map((m) => (
                    <li key={m}>
                      {/^[0-9a-f-]{36}$/.test(m) ? (
                        m
                      ) : (
                        <Lien
                          href={chemin(langue, `/ministeres/${slugs.get(m) ?? slugMinistere(m)}`)}
                          lang={langueDesDonnees(langue)}
                        >
                          {m}
                        </Lien>
                      )}
                    </li>
                  ))}
                </ul>
              ) : null}
              {expert ? <p className="valeur">{t.champ(t.domaine.nomWeb, r.nomWeb)}</p> : null}
              {expert && r.autresNoms > 0 ? <p>{t.domaine.autresNoms(r.autresNoms)}</p> : null}
            </Couche>
            <Couche
              m={mots}
              numero={2}
              titre={t.serveurs.titre}
              source={t.serveurs.source}
              date={dates.domaine}
              niveau={r.serveurs.niveau}
            >
              <p>{t.serveurs.valeur(r.serveurs.ns.length)}</p>
              <Societes liste={societesDesHotes(r.serveurs.hotes)} m={mots} />
              {expert ? <Valeurs valeurs={r.serveurs.ns} /> : null}
              <RaisonNote raison={r.serveurs.raison} m={mots} />
              {r.serveurs.dnssec === null ? null : (
                <p>
                  {r.serveurs.dnssec ? t.serveurs.dnssecOui : t.serveurs.dnssecNon}{" "}
                  <Lien href={chemin(langue, "/questions-frequentes#glossaire")}>{t.serveurs.dnssecLien}</Lien>
                </p>
              )}
            </Couche>
            <Couche
              m={mots}
              numero={3}
              titre={t.adresses.titre}
              source={t.adresses.source}
              date={dates.nom}
              niveau={web === null ? null : niveauAdresses(web)}
            >
              {web === null ? (
                <p>{t.nonDetermine}</p>
              ) : (
                <>
                  <p>{etatAdresses(web, t, expert)}</p>
                  {web.familleEnEchec === null ? null : <p>{t.adresses.familleEnEchec(web.familleEnEchec)}</p>}
                  {web.controle === null ? null : (
                    <p>
                      {t.adresses.controle(
                        web.controle.resolveur in t.resolveurs
                          ? t.resolveurs[web.controle.resolveur as keyof typeof t.resolveurs]
                          : web.controle.resolveur,
                        web.controle.accord,
                      )}
                    </p>
                  )}
                  {expert && web.cname.length > 0 ? (
                    <>
                      <p>{t.adresses.cname}</p>
                      <Valeurs valeurs={web.cname} />
                    </>
                  ) : null}
                  {expert && web.reseaux.some((x) => x.plage !== null) ? (
                    <>
                      <p>{t.adresses.plages}</p>
                      <Valeurs valeurs={web.reseaux.flatMap((x) => (x.plage === null ? [] : [plage(x.plage, t)]))} />
                    </>
                  ) : null}
                </>
              )}
            </Couche>
            <Couche m={mots} numero={4} titre={t.reseau.titre} source={t.reseau.source} date={s.ris} niveau={null}>
              {web === null || web.reseaux.length === 0 ? (
                <p>{t.reseau.aucun}</p>
              ) : (
                <ul className="couche-liste">
                  {[...new Map(web.reseaux.map((x) => [x.as, x])).values()].map((x) => (
                    <li key={x.as}>
                      <span className="valeur">{t.as(x.as)}</span>
                      {x.titulaire === null ? null : `\u00a0· ${x.titulaire}`}
                      {expert && x.pays !== null ? (
                        <p className="releve-note">{t.reseau.enregistre(pays(x.pays))}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </Couche>
            <Couche
              m={mots}
              numero={5}
              titre={t.exploitant.titre}
              source={t.exploitant.source}
              lien={chemin(langue, "/methode")}
              date={null}
              niveau={niveauDesExploitants}
            >
              {exploitants.length === 0 ? (
                <p>{t.exploitant.aucune}</p>
              ) : (
                <ul className="couche-liste">
                  {exploitants.map((e, i) => (
                    <li key={`${e.role}-${e.societe?.cle ?? i}`}>
                      <p>
                        {t.exploitant.role[e.role]}{" "}
                        {e.societe === null ? (
                          t.exploitant.sansSociete
                        ) : (
                          <LienSociete langue={langue} cle={e.societe.cle}>
                            <Texte texte={t.societe(nomAffiche(e.societe.nom, langue), pays(e.societe.pays))} />
                          </LienSociete>
                        )}
                      </p>
                      {niveauDesExploitants === null ? (
                        <p className="releve-note">{t.champ(t.niveau, niveau(e.niveauSociete))}</p>
                      ) : null}
                      {/* The evidence is the collection's own words (« plage … de la liste officielle »). */}
                      {expert ? (
                        <p className="releve-note">
                          <AvecValeurFrancaise
                            langue={langue}
                            phrase={(preuve) => t.champ(t.exploitant.preuve, preuve)}
                            valeur={e.preuve}
                          />
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </Couche>
            <Couche
              m={mots}
              numero={6}
              titre={t.mere.titre}
              source={t.exploitant.source}
              lien={chemin(langue, "/methode")}
              date={null}
              niveau={niveauDesMeres}
            >
              {meres.length === 0 ? (
                <p>{t.nonDetermine}</p>
              ) : (
                <ul className="couche-liste">
                  {meres.map(({ so, mere, jusquALaMere }) => (
                    <li key={so.cle}>
                      {mere === null ? (
                        majuscule(t.mere.nonTrouvee(so.mereCherchee === null ? null : date(so.mereCherchee)))
                      ) : mere === "sommet" ? (
                        <LienSociete langue={langue} cle={so.cle}>
                          {so.nature === null
                            ? t.mere.sommet(nomAffiche(so.nom, langue))
                            : t.mere.nature(
                                nomAffiche(so.nom, langue),
                                dictionnaire(langue).reponses.natures[so.nature],
                              )}
                        </LienSociete>
                      ) : mere.page && mere.nom !== null ? (
                        <LienSociete langue={langue} cle={mere.cle}>
                          <Texte texte={t.societe(nomAffiche(mere.nom, langue), pays(mere.pays))} />
                        </LienSociete>
                      ) : (
                        <Texte
                          texte={t.societe(
                            mere.nom === null ? t.mere.nomNonPublie : nomAffiche(mere.nom, langue),
                            pays(mere.pays),
                          )}
                        />
                      )}
                      {mere === null || niveauDesMeres !== null ? null : (
                        <p className="releve-note">{t.champ(t.niveau, niveau(jusquALaMere))}</p>
                      )}
                      {expert && so.maillons.length > 0 ? (
                        <p className="releve-note">
                          <Texte
                            texte={`${t.mere.chaine([so, ...so.maillons].map((x) => nomAffiche(x.nom, langue)))}.`}
                          />
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </Couche>
            <Couche
              m={mots}
              numero={7}
              titre={t.pays.titre}
              source={t.exploitant.source}
              lien={chemin(langue, "/methode")}
              date={null}
              niveau={web?.niveau ?? null}
            >
              <>
                {meres.length === 0 ? (
                  <p>{web === null ? t.nonDetermine : categorie(web.categorie)}</p>
                ) : (
                  <ul className="couche-liste">
                    {meres.map(({ so, mere }) => (
                      <li key={so.cle} className={conclue && estHorsUE(so.categorie) ? "hors-ue" : undefined}>
                        {/* The retained seat (the farther of the company's and its parent's), then both seats
                          when they differ, or the parent left undetermined. */}
                        {so.categorie === "non déterminé" ? (
                          <Texte
                            texte={t.pays.societeSeule(
                              pays(so.pays),
                              so.mereCherchee === null ? null : date(so.mereCherchee),
                            )}
                          />
                        ) : so.paysRetenu === null ? (
                          <Texte texte={t.pays.valeur(pays(so.pays), categorie(so.categorie))} />
                        ) : (
                          <LienPays langue={langue} code={so.paysRetenu}>
                            <Texte texte={t.pays.valeur(pays(so.paysRetenu), categorie(so.categorie))} />
                          </LienPays>
                        )}
                        {mere === null ? (
                          so.categorie === "non déterminé" ? null : (
                            <p className="releve-note">{t.pays.sansMere}</p>
                          )
                        ) : mere !== "sommet" && mere.pays !== null && mere.pays !== so.pays ? (
                          <p className="releve-note">
                            <Texte texte={t.pays.deuxSieges(pays(so.pays), pays(mere.pays))} />
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
                <RaisonNote raison={web?.raison ?? null} m={mots} />
              </>
            </Couche>
            <Couche
              m={mots}
              numero={8}
              titre={t.cdn.titre}
              source={t.cdn.source}
              lien={chemin(langue, "/methode")}
              date={dates.nom}
              niveau={null}
            >
              <p>
                {web?.cdn
                  ? t.liste([
                      web.cdn.nom,
                      t.cdn.methode[web.cdn.methode as keyof typeof t.cdn.methode] ?? web.cdn.methode,
                    ])
                  : t.cdn.aucun}
              </p>
            </Couche>
            <Couche
              m={mots}
              numero={9}
              titre={t.secnumcloud.titre}
              source={t.secnumcloud.source}
              date={null}
              niveau={null}
            >
              <p>{t.secnumcloud.valeur}</p>
            </Couche>
          </ol>
        </section>
        <aside className="radiographie-chaine" aria-labelledby="titre-chaine">
          <h2 id="titre-chaine" className="etiquette-capitales">
            {t.chaine}
          </h2>
          <Chaine etapes={etapes} />
        </aside>
        <CoucheLue />
      </div>
      <section className="releve" aria-labelledby="titre-messagerie">
        <h2 id="titre-messagerie">{t.messagerie.titre}</h2>
        {r.messagerie.etat === "aucun" ? (
          <p>{t.messagerie.aucun}</p>
        ) : r.messagerie.etat === "nul" ? (
          <p>{t.messagerie.nul}</p>
        ) : r.messagerie.etat === "echec" ? (
          <p>{t.messagerie.echec}</p>
        ) : (
          <>
            <Societes liste={societesDesHotes(r.messagerie.hotes)} m={mots} />
            {expert ? <Valeurs valeurs={r.messagerie.mx.map((m) => m.hote)} /> : null}
            <p className="releve-note">{verdictDe(r.messagerie, mots)}</p>
            <RaisonNote raison={r.messagerie.raison} m={mots} />
          </>
        )}
      </section>
      <Verifier langue={langue} nomWeb={r.nomWeb} domaine={r.domaine} />
    </div>
  );
}
