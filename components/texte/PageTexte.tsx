import { Coque } from "@/components/coque/Coque";
import { TetePage } from "@/components/coque/TetePage";
import { LienDuSite } from "@/components/texte/LienDuSite";
import { Texte } from "@/components/texte/Texte";
import { Valeur } from "@/components/texte/Valeur";
import { MOTIF_REFERENCE } from "@/lib/donnees/ouvertes";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { cheminFrancais, type Langue } from "@/lib/i18n/langue";
import { enTeteDeTexte, jsonLdQuestions } from "@/lib/referencement";
import { type CleDonnee, type PageDeTexte, questionsEnTexte, type Segment, terme } from "@/lib/textes";
import { TitrePage } from "@/components/coque/TitrePage";

/** The number of titled sections from which a text page opens with its contents. */
const SECTIONS_POUR_SOMMAIRE = 5;

/** The figures of the day a page of answers writes into its sentences (lib/donnees/reponses.ts), by their keys. */
export type Donnees = Readonly<Partial<Record<CleDonnee, string>>>;

export function Segments({
  segments,
  donnees,
  langue,
}: {
  segments: readonly Segment[];
  donnees?: Donnees | undefined;
  langue: Langue;
}) {
  return (
    <>
      {segments.map((s, i) =>
        typeof s === "string" ? (
          <Texte key={i} texte={s} />
        ) : "valeur" in s ? (
          <span key={i} className="valeur">
            <Valeur texte={s.valeur} />
          </span>
        ) : "citation" in s ? (
          <q key={i}>
            <Texte texte={s.citation} />
          </q>
        ) : "donnee" in s ? (
          // A figure of the day, in the sentence's own type (proportional digits: a figure inside a sentence). The
          // reference to cite is etat.json's own, in French: marked as such on an English page (WCAG 3.1.2).
          s.donnee === "reference" ? (
            <span
              key={i}
              className="reference"
              lang={langue !== "fr" && MOTIF_REFERENCE.test(chiffre(donnees, s.donnee)) ? "fr" : undefined}
            >
              <Texte texte={chiffre(donnees, s.donnee)} />
            </span>
          ) : (
            <Texte key={i} texte={chiffre(donnees, s.donnee)} />
          )
        ) : (
          // A link to a page in another language says that language (an English legal page's French version); its
          // words stay in the page's language.
          <LienDuSite key={i} lien={s.langue === undefined ? { href: s.vers } : { href: s.vers, hrefLang: s.langue }}>
            <Texte texte={s.lien} />
          </LienDuSite>
        ),
      )}
    </>
  );
}

/** A figure of the day: a page that names one reads them all (lib/donnees/reponses.ts); a missing one is a mistake. */
function chiffre(donnees: Donnees | undefined, cle: CleDonnee): string {
  const valeur = donnees?.[cle];
  if (valeur === undefined) throw new Error(`Sovermap : la donnée « ${cle} » manque à la page`);
  return valeur;
}

/**
 * A text page of the site: its title, its sections, its sources and, on the two legal pages, the day of its
 * last revision. In its language, with the same page in the other one.
 */
export function PageTexte({
  page,
  langue,
  donnees,
}: {
  page: PageDeTexte;
  langue: Langue;
  /** The day's figures, for a page whose sentences name some (the pages of answers). */
  donnees?: Donnees;
}) {
  const t = dictionnaire(langue).textes;
  // A long page (five titled sections or more) opens with its contents: each title leads to its section, by the
  // section's own address when it has one (a question's: it can be shared).
  const titres = page.sections.flatMap((s, i) =>
    s.titre === undefined ? [] : [{ i, titre: s.titre, ancre: s.ancre ?? `section-${i}` }],
  );
  const sommaire = titres.length >= SECTIONS_POUR_SOMMAIRE;
  // The page of answers also says its questions to the engines (schema.org FAQPage): the same words as the page.
  const guillemets = langue === "fr" ? (["«\u00a0", "\u00a0»"] as const) : (["“", "”"] as const);
  const questions =
    cheminFrancais(page.chemin) === "/questions-frequentes"
      ? questionsEnTexte(page, (cle) => chiffre(donnees, cle), guillemets)
      : null;
  return (
    <Coque langue={langue} entete={enTeteDeTexte(page, langue)}>
      <TetePage
        langue={langue}
        miettes={[{ nom: page.titre, chemin: page.chemin }]}
        titre={<TitrePage>{page.titre}</TitrePage>}
        // A translated legal page's notice, at its head: the French version is authoritative.
        precision={
          page.avis === undefined ? null : (
            <p className="releve-note">
              <Segments segments={page.avis} donnees={donnees} langue={langue} />
            </p>
          )
        }
        phrases={[page.chapo]}
      />
      {questions === null ? null : (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdQuestions(questions) }} />
      )}
      {sommaire ? (
        <nav className="texte-sommaire" aria-labelledby="texte-sommaire">
          <h2 id="texte-sommaire">{t.sommaire}</h2>
          <ol>
            {titres.map(({ i, titre, ancre }) => (
              <li key={i}>
                <a href={`#${ancre}`}>
                  <Texte texte={titre} />
                </a>
              </li>
            ))}
          </ol>
        </nav>
      ) : null}
      {page.sections.map((s, i) => (
        <section
          key={i}
          className="texte-section"
          id={s.ancre}
          aria-labelledby={s.titre === undefined ? undefined : `section-${i}`}
        >
          {s.titre === undefined ? null : (
            <h2 id={`section-${i}`}>
              <Texte texte={s.titre} />
            </h2>
          )}
          {s.blocs.map((b, j) =>
            "paragraphe" in b ? (
              <p key={j}>
                <Segments segments={b.paragraphe} donnees={donnees} langue={langue} />
              </p>
            ) : b.termes === true ? (
              <dl key={j} className="definitions">
                {b.liste.map(terme).map(({ mot, sens }) => (
                  <div key={mot}>
                    <dt>{mot}</dt>
                    <dd>
                      <Segments segments={sens} donnees={donnees} langue={langue} />
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <ul key={j}>
                {b.liste.map((e, k) => (
                  <li key={k}>
                    <Segments segments={e} donnees={donnees} langue={langue} />
                  </li>
                ))}
              </ul>
            ),
          )}
        </section>
      ))}
      {/* One source is one line: it needs no heading of its own. */}
      <section
        className="texte-sources"
        aria-labelledby={page.sources.length > 1 ? "texte-sources" : undefined}
        aria-label={page.sources.length > 1 ? undefined : t.sources}
      >
        {page.sources.length > 1 ? <h2 id="texte-sources">{t.sources}</h2> : null}
        {page.sources.length > 1 ? (
          <ul>
            {page.sources.map((s, i) => (
              <li key={i}>
                <Segments segments={s} donnees={donnees} langue={langue} />
              </li>
            ))}
          </ul>
        ) : (
          page.sources.map((s, i) => (
            <p key={i}>
              <Segments segments={s} donnees={donnees} langue={langue} />
            </p>
          ))
        )}
        {page.datee === true ? (
          <p className="releve-note texte-revision">{t.revision(formats(langue).dateDite(page.revision))}</p>
        ) : null}
      </section>
    </Coque>
  );
}
