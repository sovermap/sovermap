import type { Langue } from "@/lib/i18n/langue";
import { MORCEAUX } from "@/lib/i18n/navigateur-morceaux";

/**
 * « Vérifiez vous-même »: the DNS questions of the measurement, as commands to paste. `nomWeb` is the name that answers for
 * the site, `domaine` the one that carries its name servers and its mail.
 */
export function Verifier({ langue, nomWeb, domaine }: { langue: Langue; nomWeb: string; domaine: string }) {
  const t = MORCEAUX[langue].verifier;
  const questions = [
    ["A", nomWeb],
    ["NS", domaine],
    ["MX", domaine],
  ] as const;
  return (
    <section className="releve" aria-labelledby="titre-verifier">
      <h2 id="titre-verifier">{t.titre}</h2>
      <p>{t.chapo}</p>
      <h3 className="etiquette-capitales">{t.windows}</h3>
      {/* A block of commands may scroll sideways on a phone: it is reachable from the keyboard (WCAG 2.1.1). */}
      <pre className="commande valeur" tabIndex={0} aria-label={t.windows}>
        {questions.map(([type, nom]) => t.commandeWindows(type, nom)).join("\n")}
      </pre>
      <h3 className="etiquette-capitales">{t.macLinux}</h3>
      <pre className="commande valeur" tabIndex={0} aria-label={t.macLinux}>
        {questions.map(([type, nom]) => t.commandeDig(type, nom)).join("\n")}
      </pre>
    </section>
  );
}
