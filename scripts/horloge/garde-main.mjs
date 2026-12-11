// The guard of the clock's deployment (chantier 6, B.3): the Worker is deployed from « main » only, and only the files
// of the tip of « origin/main ». On 10/12/2026 it was redeployed twice, once from a branch that lacked a rule of « main ».
// Pure but for the `git` function it is given (the tests give it a made-up one); the deployment gives it the real one.

/**
 * Why the files in hand are not those of the tip of « main », or null when they are. Any error of `git` is a refusal.
 * @param {(...args: string[]) => string} git runs `git` with fixed arguments and returns its trimmed output, or throws
 * @returns {string | null}
 */
export function refusDeploiement(git) {
  try {
    if (git("rev-parse", "--abbrev-ref", "HEAD") !== "main") return "la branche courante n'est pas main";
    git("fetch", "--quiet", "origin", "main");
    if (git("rev-parse", "HEAD") !== git("rev-parse", "origin/main")) return "main n'est pas au bout de origin/main";
    if (git("status", "--porcelain", "--", "horloge") !== "") {
      return "le dossier horloge/ a des changements non enregistrés";
    }
  } catch {
    return "git ne répond pas comme attendu";
  }
  return null;
}
