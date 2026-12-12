// The rules of `npm run scan:prive` (MEGA C3, B.1 and § 0.9), as pure functions, tested in tests/.
// Nothing personal is ever written here: the Windows user name comes from the system at run time, and the forbidden
// words and the old repository's hashes from the local folder `.prive/`, which Git never versions (in the CI, the job
// « mots-interdits » reads them from a secret). A finding never prints the private value it matched. The shared rules
// (paths, addresses, words, identities) live in ./mots-interdits.mjs, without any dependency.
import {
  adressePermise,
  CHEMIN_PERSONNEL,
  chercher,
  identitePermise,
  type ListeCompilee,
  SIGNATURE_DEPENDABOT,
  sansSignatureDependabot,
} from "./mots-interdits.mjs";
import { SECRET_PATTERNS } from "./motifs-secrets";

export type ScanContext = {
  /** Windows user name, read at run time; null outside Windows (the check is then skipped). */
  windowsUser: string | null;
  /** The forbidden words and old hashes, compiled; null when the list is not on this machine (the CI). */
  liste: ListeCompilee | null;
};

export type Finding = { where: string; kind: string };

// Any letter, accented or not, and the full-width at sign too (« ＠ »; the fresh audit of the whole site, G.9).
const EMAIL = /[\p{L}\p{N}._%+-]+[@＠][\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,}/gu;

/** Addresses that may appear anywhere: GitHub and Anthropic no-reply addresses, the project's own domain, examples. */
export const emailAllowed = adressePermise;

/**
 * The private items found in one text (a file, a commit message, the lines a commit adds): a personal path, an e-mail
 * address that is not allowed, a private key or a token (the shapes of motifs-secrets.ts), the Windows user name, a
 * forbidden word or a hash of the old repository. Line by line, so that a finding says where, never what. In public data
 * (`donnees: true`: the copies of the referentials), the words marked « ~ » (a first name, a common word, a word of the
 * data) are not searched (B.1, point 2); a hash always is.
 */
export function scanText(
  text: string,
  where: string,
  context: ScanContext,
  options: { donnees?: boolean } = {},
): Finding[] {
  const findings: Finding[] = [];
  const user = context.windowsUser?.toLowerCase() ?? "";
  text.split(/\r?\n/).forEach((line, index) => {
    const at = `${where}:${index + 1}`;
    if (CHEMIN_PERSONNEL.test(line)) findings.push({ where: at, kind: "chemin vers un dossier d'utilisateur Windows" });
    for (const match of line.matchAll(EMAIL)) {
      const email = match[0];
      if (!emailAllowed(email)) {
        findings.push({ where: at, kind: `adresse e-mail non autorisée (@${email.split(/[@＠]/)[1] ?? "?"})` });
      }
    }
    for (const [genre, motif] of SECRET_PATTERNS) if (motif.test(line)) findings.push({ where: at, kind: genre });
    if (user.length >= 3 && line.toLowerCase().includes(user)) {
      findings.push({ where: at, kind: "nom d'utilisateur Windows" });
    }
    if (context.liste !== null) {
      const trouves = chercher(line, context.liste, { donnees: options.donnees === true });
      for (const numero of trouves.mots) findings.push({ where: at, kind: `mot interdit n° ${numero}` });
      if (trouves.empreintes > 0) findings.push({ where: at, kind: "empreinte de l'ancien dépôt" });
    }
  });
  return findings;
}

/** Dependabot's sign-off line, exactly (brief of chantier 2, A.1). */
export const DEPENDABOT_SIGNOFF = SIGNATURE_DEPENDABOT;

/** A commit message: the rules of any text, except that exact sign-off line (the same address elsewhere still fails). */
export function scanCommitMessage(message: string, where: string, context: ScanContext): Finding[] {
  return scanText(sansSignatureDependabot(message), where, context);
}

export type CommitIdentity = { authorName: string; authorEmail: string; committerName: string; committerEmail: string };

/**
 * Author and committer of a commit (MEGA C3, § 0.9): the robot, the GitHub Actions robot, Dependabot or GitHub itself,
 * each with its own no-reply address. Anything else is a finding; the value itself is never printed.
 */
export function scanIdentity(identity: CommitIdentity, where: string): Finding[] {
  const findings: Finding[] = [];
  const check = (name: string, email: string, role: string) => {
    if (!identitePermise(name, email)) {
      findings.push({
        where: `${where} (${role})`,
        kind: "identité non autorisée (ni le robot, ni un robot de GitHub)",
      });
    }
  };
  check(identity.authorName, identity.authorEmail, "auteur");
  check(identity.committerName, identity.committerEmail, "committer");
  return findings;
}

/**
 * Closed by default (the owner's answer to point 13 of chantier 2): on the owner's PC, the scan refuses to pass when the
 * list is missing, has no word or no hash of the old repository (without them, the old history would pass in silence);
 * in the CI, where it never is, it passes and says that the job « mots-interdits » reads it.
 */
export function etatListe(
  liste: { mots: number; empreintes: number } | null,
  enCI: boolean,
): { ok: boolean; texte: string } {
  if (liste !== null && liste.mots > 0 && liste.empreintes > 0) {
    return { ok: true, texte: `liste locale : ${liste.mots} mots, ${liste.empreintes} empreintes` };
  }
  if (liste === null && enCI) {
    return { ok: true, texte: "liste absente en CI : la tâche « mots-interdits » la lit dans son secret" };
  }
  const manque = liste === null ? "absente" : liste.mots === 0 ? "sans aucun mot" : "sans aucune empreinte";
  return { ok: false, texte: `liste des mots interdits ${manque} (.prive/ à la racine du dépôt) : contrôle fermé` };
}
