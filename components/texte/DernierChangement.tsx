import type { Changement } from "@/lib/donnees/journal";
import { phraseDuDernierChangement, phraseDuDernierMouvement } from "@/lib/donnees/phrases";
import type { IndexSocietes } from "@/lib/donnees/radiographie";
import { changeDExploitant, dernierChangement, dernierMouvement } from "@/lib/donnees/recents";
import { joursRecents, signaturesDuJour } from "@/lib/donnees/recents-lecture";
import { dictionnaire } from "@/lib/i18n/dictionnaire";
import { formats } from "@/lib/i18n/format";
import { chemin, type Langue } from "@/lib/i18n/langue";
import { Lien } from "./Lien";

/** The line, and the way to that day's journal. */
function Ligne({ date, phrase, langue }: { date: string; phrase: string; langue: Langue }) {
  return (
    <p className="releve-note">
      {phrase}{" "}
      <Lien href={chemin(langue, `/journal/${date}`)}>
        {dictionnaire(langue).reponses.recent.lien(formats(langue).dateDite(date))}
      </Lien>
    </p>
  );
}

/**
 * The last change of operator among the domains of a page, with its day: nothing when none did in the last days of the
 * journal. For the pages prepared at build only: it reads those days (once for them all), and the companies' whole table.
 */
export async function DernierChangement({
  duGroupe,
  tient,
  societes,
  langue,
}: {
  duGroupe: (domaine: string) => boolean;
  /** On the page of one domain (its name is then not said again): whether the day still shows what a change brought. */
  tient?: (c: Changement) => boolean;
  societes: IndexSocietes;
  langue: Langue;
}) {
  const dernier = dernierChangement(await joursRecents(), (c) => duGroupe(c.domaine) && changeDExploitant(c));
  // The latest one no longer shown by the day's record: an older one would be no better.
  const changements = dernier?.changements.filter((c) => tient?.(c) ?? true) ?? [];
  if (dernier === null || changements.length === 0) return null;
  const { nomDeLExploitant } = await import("@/lib/journal-phrases");
  const phrase = phraseDuDernierChangement(
    { date: dernier.date, changements },
    tient !== undefined,
    (cle) => nomDeLExploitant(cle, societes),
    langue,
  );
  return <Ligne date={dernier.date} phrase={phrase} langue={langue} />;
}

/** The last day a domain came to an operator of the page, or left it: a company (`seul`), or those of a country. Same rule. */
export async function DernierMouvement({
  duGroupe,
  seul,
  langue,
}: {
  duGroupe: (cle: string) => boolean;
  seul: boolean;
  langue: Langue;
}) {
  const dernier = dernierMouvement(await joursRecents(), await signaturesDuJour(), duGroupe);
  if (dernier === null) return null;
  return <Ligne date={dernier.date} phrase={phraseDuDernierMouvement(dernier, seul, langue)} langue={langue} />;
}
