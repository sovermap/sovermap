import Link from "next/link";
import type { ReactNode } from "react";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { LienDuSite } from "@/components/texte/LienDuSite";
import { Texte } from "@/components/texte/Texte";
import { Valeur } from "@/components/texte/Valeur";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, cheminFrancais, type Langue } from "@/lib/i18n/langue";
import type { PageDeTexte, Segment } from "@/lib/textes";

function Segments({ segments }: { segments: readonly Segment[] }) {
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
        ) : (
          // A link to a page in another language says that language (an English legal page's French version); its
          // words stay in the page's language.
          <LienDuSite key={i} lien={s.langue === undefined ? { href: s.vers } : { href: s.vers, hrefLang: s.langue }}>
            {s.lien}
          </LienDuSite>
        ),
      )}
    </>
  );
}

/**
 * A text page of the site (part E): its title, a notice by the title while the publisher has not read the text again
 * (brief E.3: clear, and from the first reading), its sections, its sources and the day of its last revision; once
 * read again, one line at the foot of the page instead. A page that reads the day's state (the sources page) gives
 * that part as its children, after its sections. In its language (plan K), with the same page in the other one.
 */
export function PageTexte({ page, langue, children }: { page: PageDeTexte; langue: Langue; children?: ReactNode }) {
  const t = dictionnaire(langue).textes;
  return (
    <Coque langue={langue} traduction={cheminFrancais(page.chemin)}>
      <FilAriane langue={langue} miettes={[{ nom: page.titre, chemin: page.chemin }]} />
      <h1 className="titre-page">{page.titre}</h1>
      {page.relu ? null : <p className="note texte-ia">{t.iaNonRelu}</p>}
      {/* A translated legal page's notice, at its head (plan K): the French version is authoritative. */}
      {page.avis === undefined ? null : (
        <p className="note texte-avis">
          <Segments segments={page.avis} />
        </p>
      )}
      <p className="chapo">{page.chapo}</p>
      {page.sections.map((s, i) => (
        <section
          key={i}
          className="texte-section"
          id={s.ancre}
          aria-labelledby={s.titre === undefined ? undefined : `section-${i}`}
        >
          {s.titre === undefined ? null : <h2 id={`section-${i}`}>{s.titre}</h2>}
          {s.blocs.map((b, j) =>
            "paragraphe" in b ? (
              <p key={j}>
                <Segments segments={b.paragraphe} />
              </p>
            ) : (
              <ul key={j}>
                {b.liste.map((e, k) => (
                  <li key={k}>
                    <Segments segments={e} />
                  </li>
                ))}
              </ul>
            ),
          )}
        </section>
      ))}
      {children}
      <section className="texte-sources" aria-labelledby="texte-sources">
        <h2 id="texte-sources">{t.sources}</h2>
        <ul>
          {page.sources.map((s, i) => (
            <li key={i}>
              <Segments segments={s} />
            </li>
          ))}
        </ul>
        <p className="releve-note texte-revision">{t.revision(formats(langue).date(page.revision))}</p>
      </section>
      {page.relu ? (
        <p className="releve-note">
          {t.iaRelu}{" "}
          <Link href={chemin(langue, "/credits")} prefetch={false}>
            {t.voirCredits}
          </Link>
        </p>
      ) : null}
    </Coque>
  );
}
