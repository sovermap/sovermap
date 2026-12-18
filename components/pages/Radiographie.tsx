import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Coque } from "@/components/coque/Coque";
import { FilAriane } from "@/components/coque/FilAriane";
import { type Mode, VueRadiographie } from "@/components/radiographie/Radiographie";
import { Citer } from "@/components/texte/Citer";
import { Valeur } from "@/components/texte/Valeur";
import { adressePropre, type Regles } from "@/lib/adresse-propre";
import { fiche } from "@/lib/donnees/fiches";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { lireMinisteres, type Ministere } from "@/lib/donnees/ministeres";
import {
  lireIndexAs,
  lireIndexMinisteres,
  lireIndexSocietes,
  radiographieDe,
  sourcesDe,
} from "@/lib/donnees/radiographie";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { alternatesDe, partageDe, robotsDe } from "@/lib/referencement";
import { titreOnglet } from "@/lib/titre-onglet";
import type { EnregistrementDomaine, EnregistrementNom } from "@/pipeline/publication";
import { estNomDns } from "@/pipeline/schemas";
import type { PropsPageA, PropsRouteA } from "./proprietes";
import { MarqueDeTitre } from "@/components/coque/Logo";

/** The one key of a Radiographie's address: « mode=expert », the Expert view; the simple view has none (G.9). */
const REGLES: Regles = { mode: (valeur) => (valeur === "expert" ? valeur : null) };

/** The domain of the address, lower case, if it is a DNS name; null otherwise (the page answers « not found »). */
function domaineDe(brut: string): string | null {
  let d: string;
  try {
    d = decodeURIComponent(brut).toLowerCase();
  } catch {
    return null;
  }
  return estNomDns(d) ? d : null;
}

/** A record of the « État » perimeter: the only ones with an English Radiographie (plan K; plan § 11). */
const deLEtat = (enregistrement: unknown): boolean => (enregistrement as EnregistrementDomaine).perimetre === "État";

export async function metadonneesRadiographie(
  langue: Langue,
  { params, searchParams }: PropsRouteA<"domaine">,
): Promise<Metadata> {
  const t = dictionnaire(langue).radiographie;
  const brut = (await params).domaine;
  const domaine = domaineDe(brut);
  // An address that is not clean answers a 308 (the page, G.9): nothing is read for it.
  if (domaine === null || brut !== domaine) return {};
  const cheminFr = `/radiographie/${domaine}`;
  if (!adressePropre(chemin(langue, cheminFr), await searchParams, REGLES).propre) return {};
  // The indexing policy (docs/referencement.md): the Radiographies of the « État » perimeter only, and never a page
  // whose data could not be read. Behind a closed door, the reader reads nothing.
  const etat = await lecteur.etat();
  const lu = etat.statut === "ok" ? await fiche((c) => lecteur.fichier(c), "domaines", domaine) : etat;
  const estDeLEtat = lu.statut === "ok" && deLEtat(lu.donnees);
  // Beyond the « État » perimeter, no English Radiographie: the page answers « not found ».
  if (langue === "en" && !estDeLEtat) return { robots: robotsDe(false) };
  return {
    title: titreOnglet(t.ongletPage(domaine), langue),
    description: t.description(domaine),
    alternates: alternatesDe(langue, cheminFr, estDeLEtat),
    robots: robotsDe(estDeLEtat),
    openGraph: partageDe(
      "radiographie",
      dictionnaire(langue).meta.titre(titreOnglet(t.ongletPage(domaine), langue)),
      t.description(domaine),
      langue,
    ),
  };
}

// The Radiographie of a domain (D.2; spec R2, R3, R5): its layers from the site to the country of a seat, each with
// its source, its date and its level. Behind a closed door, no data is read: the page answers « not found » (the door's
// rewrite already sends the address there in production). A domain the day's state does not publish: « not found »;
// in English, a domain beyond the « État » perimeter too (plan K: its French Radiographie is the one there is).
export async function PageRadiographie({ langue, params, searchParams }: PropsPageA<"domaine">) {
  const t = dictionnaire(langue).radiographie;
  const brut = (await params).domaine;
  const domaine = domaineDe(brut);
  if (domaine === null) notFound();
  // One address per domain and view (G.9): the domain in lower case (an encoded one never reaches the page: lib/porte.ts),
  // then only « mode=expert ». Any other answers a 308 to it before any read: each would be a new entry of the CDN.
  const { adresse, propre, valeurs } = adressePropre(
    chemin(langue, `/radiographie/${domaine}`),
    await searchParams,
    REGLES,
  );
  if (brut !== domaine || !propre) permanentRedirect(adresse);
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  const vue: Mode = valeurs.mode === "expert" ? "expert" : "simple";
  const lire = (c: string) => lecteur.fichier(c);
  // The three indexes do not depend on the domain's record: their reads start with it, so that a first visit waits for
  // one round trip less (chantier 8, D.3). A read that fails is handled where the indexes are used, as before.
  const lecturesIndex =
    etat.statut === "ok"
      ? Promise.all([lire("index/exploitants.json"), lire("index/as.json"), lire("index/ministeres.json")])
      : null;
  lecturesIndex?.catch(() => undefined);
  const lu = etat.statut === "ok" ? await fiche(lire, "domaines", domaine, etat.donnees.date) : etat;
  if (lu.statut === "absent" || lu.statut === "porte fermée") notFound();
  if (lu.statut !== "ok" || etat.statut !== "ok") indisponible();
  // The records were checked against their schemas (lib/donnees/fiches.ts); the indexes are checked here.
  const enregistrement = lu.donnees as unknown as EnregistrementDomaine;
  if (langue === "en" && !deLEtat(enregistrement)) notFound();
  if (lecturesIndex === null) indisponible();
  const [web, [societes, as, ministeres]] = await Promise.all([
    fiche(lire, "noms", enregistrement.nomWeb, etat.donnees.date),
    lecturesIndex,
  ]);
  // A read that failed, or an index that does not pass its checks, is an error, never kept by the CDN: it would show
  // « non déterminé » or « aucun réseau » as facts. Only a file that does not exist yet stands for « not published »
  // (the review of PR 22).
  if ([web, societes, as, ministeres].some((l) => l.statut === "indisponible" || l.statut === "porte fermée")) {
    indisponible();
  }
  const indexSocietes = societes.statut === "ok" ? lireIndexSocietes(societes.donnees) : new Map();
  const indexAs = as.statut === "ok" ? lireIndexAs(as.donnees) : new Map();
  const indexMinisteres = ministeres.statut === "ok" ? lireIndexMinisteres(ministeres.donnees) : new Map();
  // Each ministry's address as its own page has it (two names that give one address keep the end of their id).
  const slugs = new Map<string, string>(
    (ministeres.statut === "ok" ? (lireMinisteres(ministeres.donnees) ?? []) : []).map((m: Ministere) => [
      m.nom,
      m.slug,
    ]),
  );
  if (indexSocietes === null || indexAs === null || indexMinisteres === null) indisponible();
  const r = radiographieDe(enregistrement, web.statut === "ok" ? (web.donnees as unknown as EnregistrementNom) : null, {
    societes: indexSocietes,
    as: indexAs,
    ministeres: indexMinisteres,
  });
  const s = sourcesDe(etat.donnees);
  // The accent arc of the logo: the collection's verdict, a company serving the domain (or its parent) outside the EU.
  const horsUE = r.web?.horsUE === true;
  // Each layer is dated by the record it was read from: the day before's, when today's could not be read.
  const dates = { domaine: lu.date, nom: web.statut === "ok" ? web.date : lu.date };
  const cheminFr = `/radiographie/${r.domaine}${vue === "expert" ? "?mode=expert" : ""}`;
  return (
    // The switch leads to the English Radiographie of an « État » domain; of another, to the English home page.
    <Coque langue={langue} traduction={deLEtat(enregistrement) ? cheminFr : null} large>
      <FilAriane langue={langue} miettes={[{ nom: r.domaine, chemin: chemin(langue, `/radiographie/${r.domaine}`) }]} />
      <p className="etiquette-capitales">{t.surtitre}</p>
      <h1 className="titre-page radiographie-titre titre-marque">
        <MarqueDeTitre horsUE={horsUE} />
        <span>
          <Valeur texte={r.domaine} />
        </span>
      </h1>
      {horsUE ? <p className="marque-fil hors-ue">{dictionnaire(langue).coque.filHorsUE}</p> : null}
      <p className="chapo">{t.chapo}</p>
      <p className="releve-note">
        {t.limites}
        <Link href={chemin(langue, "/methode#ce-que-sovermap-montre")} prefetch={false}>
          {t.limitesLien}
        </Link>
        {t.limitesFin}
      </p>
      <VueRadiographie r={r} s={s} dates={dates} slugs={slugs} mode={vue} langue={langue} />
      <Citer
        titre={t.titre(r.domaine)}
        chemin={chemin(langue, `/radiographie/${r.domaine}`)}
        date={lu.date}
        langue={langue}
      />
    </Coque>
  );
}
