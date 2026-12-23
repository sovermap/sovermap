// Does this pull request ask for a trial of the collection (collecte.yml, the job « jour »)? Plain Node, no dependency.
// Read from the merge commit that GitHub checks out for a pull request: its first parent is main. Prints « utile=oui » or
// « utile=non » for $GITHUB_OUTPUT; what cannot be read is a yes (scripts/fusion/regles.mjs, `demandeUnEssai`).
//   node scripts/fusion/essai-utile.mjs
import { execFileSync } from "node:child_process";
import { demandeUnEssai } from "./regles.mjs";

const git = (...arguments_) => execFileSync("git", arguments_, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

function utile() {
  try {
    const deux = (fichier) => ({
      avant: JSON.parse(git("show", `HEAD^1:${fichier}`)),
      apres: JSON.parse(git("show", `HEAD:${fichier}`)),
    });
    return demandeUnEssai({
      fichiers: git("diff", "--name-only", "--no-renames", "-z", "HEAD^1", "HEAD").split("\0").filter(Boolean),
      manifeste: deux("package.json"),
      verrou: deux("package-lock.json"),
    });
  } catch (erreur) {
    console.error(
      `essai : ce que la demande change ne se lit pas (${erreur instanceof Error ? erreur.name : "erreur"}).`,
    );
    return true;
  }
}

console.log(`utile=${utile() ? "oui" : "non"}`);
