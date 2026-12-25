import { notFound, permanentRedirect } from "next/navigation";
import { Coque } from "@/components/coque/Coque";
import { TetePage } from "@/components/coque/TetePage";
import { Chaine } from "@/components/radiographie/Chaine";
import { type Mode, VueRadiographie } from "@/components/radiographie/Radiographie";
import { Citer } from "@/components/texte/Citer";
import { DernierChangement } from "@/components/texte/DernierChangement";
import { Lien } from "@/components/texte/Lien";
import { radiographieALIndex } from "@/lib/a-l-index";
import { adressePropre, type Regles } from "@/lib/adresse-propre";
import { fiche } from "@/lib/donnees/fiches";
import { indisponible } from "@/lib/donnees/indisponible";
import { lecteur } from "@/lib/donnees/lecture";
import { lireMinisteres, type Ministere } from "@/lib/donnees/ministeres";
import { jourDuDomaine } from "@/lib/donnees/perimetre";
import { filDuSite } from "@/lib/donnees/fil";
import { descriptionDuSite, phrasesSousLaChaine } from "@/lib/donnees/phrases";
import {
  lireIndexAs,
  lireIndexMinisteres,
  lireIndexSocietes,
  type Radiographie,
  radiographieDe,
  sourcesDe,
} from "@/lib/donnees/radiographie";
import type { EnTeteDePage } from "@/lib/entete";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { titreOnglet } from "@/lib/titre-onglet";
import type { EnregistrementDomaine, EnregistrementNom } from "@/pipeline/publication";
import { estNomDns } from "@/pipeline/schemas";
import type { PropsPageA, PropsPageStatique } from "./proprietes";
import { TitrePage } from "@/components/coque/TitrePage";

/** The one key of a Radiographie's address: « mode=expert », the Expert view; the simple view has none (G.9). */
export const REGLES: Regles = { mode: (valeur) => (valeur === "expert" ? valeur : null) };

/** The domain of the address, lower case, if it is a DNS name; null otherwise (the page answers « not found »). */
export function domaineDe(brut: string): string | null {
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

/**
 * What the Radiographie of a domain says of itself in its <head>, the same for its two views (the Expert view is the same
 * page for a search: its canonical address is the simple view's, G.9): the day's answer, in its description. The engines
 * are offered the sites that people look for, in French (lib/a-l-index.ts, docs/referencement.md): no page names its
 * version in the other language.
 */
export function enTeteDuDomaine(
  langue: Langue,
  r: Pick<Radiographie, "domaine" | "nomWeb" | "web">,
  estDeLEtat: boolean,
): EnTeteDePage {
  return {
    titre: titreOnglet(dictionnaire(langue).radiographie.ongletPage(r.domaine)),
    description: descriptionDuSite(r, langue),
    adresse: `/radiographie/${r.domaine}`,
    partage: "radiographie",
    horsIndex: !radiographieALIndex(langue, r.domaine, estDeLEtat),
    seule: true,
  };
}

// The Radiographie of a domain (D.2; spec R2, R3, R5): its layers from the site to the country of a seat, each with
// its source, its date and its level. Behind a closed door, no data is read: the page answers « not found » (the door's
// rewrite already sends the address there in production). A domain the day's state does not publish: « not found »;
// in English, a domain beyond the « État » perimeter too (plan K: its French Radiographie is the one there is).
// This page is the one computed at its first visit; the domains of lib/vues.ts (PREPAREES_EN_PARTIE) are prepared at
// build, each at an address of its own that the routing sends their address to (PageRadiographiePreparee).
export async function PageRadiographie({ langue, params, searchParams }: PropsPageA<"domaine">) {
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
  return rendreRadiographie({ langue, domaine, mode: valeurs.mode === "expert" ? "expert" : "simple" });
}

/**
 * The page prepared at build for a domain, its simple view (address without a query): nothing computed at a visit, and
 * the query, if any, never read. A domain that is not written in lower case, or that the day does not publish, is « not
 * found » (the route's dynamicParams = false does the same for any value the build did not prepare).
 */
export async function PageRadiographiePreparee({ langue, params }: PropsPageStatique<"domaine">) {
  const brut = (await params).domaine;
  const domaine = domaineDe(brut);
  if (domaine === null || brut !== domaine) notFound();
  return rendreRadiographie({ langue, domaine, mode: "simple", preparee: true });
}

/**
 * The page of a domain in one of its two views: the one the address asks for, the domain already checked. Prepared at
 * build, it also says what changed last, and the day it did: that reads the last days of the journal and the index of all
 * the domains, once for all the pages of a build, never at a visit.
 */
export async function rendreRadiographie({
  langue,
  domaine,
  mode,
  preparee = false,
}: {
  langue: Langue;
  domaine: string;
  mode: Mode;
  preparee?: boolean;
}) {
  const t = dictionnaire(langue).radiographie;
  const etat = await lecteur.etat();
  if (etat.statut === "porte fermée" || etat.statut === "absent") notFound();
  const lire = (c: string) => lecteur.fichier(c);
  // The three indexes do not depend on the domain's record: their reads start with it, so that a first visit waits for
  // one round trip less. A read that fails is handled where the indexes are used, as before.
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
  // « non déterminé » or « aucun réseau » as facts. Only a file that does not exist yet stands for « not
  // published ».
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
  // The accent arc of the logo: the collection's verdict, a company serving the domain (or its parent) outside the EU;
  // never on a result that stays undetermined (two measurements that disagree).
  const horsUE = r.web?.horsUE === true && r.web.niveau !== "non déterminé";
  // Each layer is dated by the record it was read from: the day before's, when today's could not be read.
  const dates = { domaine: lu.date, nom: web.statut === "ok" ? web.date : lu.date };
  const cheminFr = `/radiographie/${r.domaine}${mode === "expert" ? "?mode=expert" : ""}`;
  const estDeLEtat = deLEtat(enregistrement);
  return (
    <Coque
      langue={langue}
      entete={enTeteDuDomaine(langue, r, estDeLEtat)}
      // The switch leads to the same view of an « État » domain in English; of another, to the English home page.
      {...(estDeLEtat ? { traduction: cheminFr } : {})}
      large
    >
      <TetePage
        langue={langue}
        miettes={[{ nom: r.domaine, chemin: chemin(langue, `/radiographie/${r.domaine}`) }]}
        nature={t.surtitre}
        modifiee={preparee ? await jourDuDomaine(r.domaine) : null}
        titre={<TitrePage horsUE={horsUE} site={r.domaine} />}
        marque={horsUE ? dictionnaire(langue).coque.filExploitantHorsUE : null}
        cartouche={
          <div className="chaine-cartouche">
            <Chaine fil={filDuSite(r, langue)} nom={t.chaine} langue={langue} />
          </div>
        }
        phrases={phrasesSousLaChaine(r, langue)}
        note={
          <>
            {t.limites}
            <Lien href={chemin(langue, "/methode#ce-que-sovermap-montre")}>{t.limitesLien}</Lien>
            {t.limitesFin}
          </>
        }
      >
        {preparee ? (
          <DernierChangement duGroupe={(x) => x === r.domaine} seul societes={indexSocietes} langue={langue} />
        ) : null}
      </TetePage>
      <VueRadiographie r={r} s={s} dates={dates} slugs={slugs} mode={mode} langue={langue} />
      <Citer
        titre={t.titre(r.domaine)}
        chemin={chemin(langue, `/radiographie/${r.domaine}`)}
        date={lu.date}
        langue={langue}
      />
    </Coque>
  );
}
