// Puts one secret into the repository's settings by a pipe, from a place that only the account holder's own computer can reach.
// Run by hand from the repository's root; it prints « écrit » or the failure's reason, never a value, never a length.
//   node scripts/entretien/poser-secret.mjs rotation
//       the private key of the robot's application, read from its folder on this PC, becomes the secret CLE_ROBOT of the
//       environment « rotation » (the only one the workflow Rotation reads; docs/rotation-donnees.md, docs/robot.md).
//   node scripts/entretien/poser-secret.mjs vercel --fin aucune
//   node scripts/entretien/poser-secret.mjs vercel --fin AAAA-MM-JJ
//       the token copied to the clipboard becomes the secret VERCEL_TOKEN of the environment « production » (the one the
//       deployment reads), and the day it ends becomes the variable VERCEL_JETON_FIN of the Actions (« aucune », or the date),
//       which the monthly check reads. Vercel does not tell a team token's end date to anyone who holds it, so it is said
//       here, by the flag, which is required: a token made with « No Expiration » is « aucune », any other is its real future
//       date. The order is the secret, then the variable, then the clipboard is emptied.
// Nothing secret goes through an argument or a file: the value is read here and handed to the robot's tool (« ghs ») on its
// standard input. The robot's tool is the application sovermap, whose rights « Secrets », « Environments » and
// « Variables » the account holder gave.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const DEPOT = "sovermap/sovermap";
export const VARIABLE_FIN = "VERCEL_JETON_FIN";
const DOSSIER_ROBOT = path.join(homedir(), ".config", "sovermap-app");
const CIBLES = {
  rotation: { nom: "CLE_ROBOT", environnement: "rotation" },
  vercel: { nom: "VERCEL_TOKEN", environnement: "production" },
};
const USAGE = "poser-secret : usage : poser-secret.mjs rotation | vercel --fin aucune|AAAA-MM-JJ";

/** Is it a private key in PEM form, whole? (The shape only: the key is never shown.) */
export function formeDeLaCle(texte) {
  return /^-----BEGIN (RSA )?PRIVATE KEY-----\r?\n[A-Za-z0-9+/=\r\n]+\r?\n-----END (RSA )?PRIVATE KEY-----\s*$/.test(
    texte,
  );
}

/** The token on the clipboard: one line, the characters of a token, nothing else. Null when it is not one. */
export function jetonDuPressePapiers(brut) {
  const texte = String(brut).trim();
  return /^[A-Za-z0-9_.-]{20,300}$/.test(texte) ? texte : null;
}

/** How the tokens of other well-known services begin: such a value is never sent to Vercel's secret. */
const DEBUTS_D_AUTRES_SERVICES = [
  "ghp_",
  "gho_",
  "ghs_",
  "ghu_",
  "ghr_",
  "github_pat_",
  "sk-",
  "xoxb-",
  "xoxp-",
  "AKIA",
  "glpat-",
  "npm_",
];
/** Does this value begin like the token of another service (GitHub, GitLab, npm, Slack, AWS, an API key)? */
export function ressembleAUnAutreService(jeton) {
  return DEBUTS_D_AUTRES_SERVICES.some((debut) => String(jeton).startsWith(debut));
}

/**
 * The end of the token as the flag says it: « aucune », or a real calendar day (AAAA-MM-JJ) after today (UTC).
 * Returns the value to keep, or null when it is neither. The value is never part of a message.
 */
export function finDuJeton(valeur, maintenant = new Date()) {
  if (valeur === "aucune") return "aucune";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(valeur));
  if (m === null) return null;
  const jour = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (jour.toISOString().slice(0, 10) !== valeur) return null;
  return valeur > maintenant.toISOString().slice(0, 10) ? valeur : null;
}

function lirePressePapiers() {
  const sortie = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", "Get-Clipboard -Raw"], {
    encoding: "utf8",
  });
  return sortie.status === 0 ? sortie.stdout : "";
}
function viderPressePapiers() {
  spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", 'Set-Clipboard -Value " "'], {
    encoding: "utf8",
  });
}
function lireCle() {
  try {
    return readFileSync(path.join(DOSSIER_ROBOT, "cle.pem"), "utf8");
  } catch {
    return "";
  }
}

/**
 * Runs the robot's tool; nothing of its output is shown (it could echo what it was given). Null when it went well, else the
 * reason, never what the tool said. « lancer » is spawnSync (a test gives its own).
 */
function lancerLeRobot(arguments_, options, lancer) {
  const envoi = lancer("bash", [path.join(DOSSIER_ROBOT, "ghs.sh"), ...arguments_], { ...options, encoding: "utf8" });
  if (envoi.error !== undefined) return `l'outil n'a pas pu partir (${String(envoi.error.code ?? "erreur")})`;
  return envoi.status === 0 ? null : `l'envoi a rendu le code ${String(envoi.status)} (rien de la sortie n'est montré)`;
}

/** The secret goes in « input », which is the tool's standard input, and nowhere in the arguments. */
export function envoyer({ nom, environnement }, valeur, lancer = spawnSync) {
  return lancerLeRobot(["secret", "set", nom, "--env", environnement, "-R", DEPOT], { input: valeur }, lancer);
}

/** A variable of the Actions is not a secret: its value (« aucune » or a date, already checked) is on the arguments. */
export function poserVariable(nom, valeur, lancer = spawnSync) {
  return lancerLeRobot(["variable", "set", nom, "-b", valeur, "-R", DEPOT], {}, lancer);
}

/**
 * @param {string[]} argv  « rotation », or « vercel --fin aucune » / « vercel --fin AAAA-MM-JJ »
 * @param {object} deps    lireCle(), lirePressePapiers(), viderPressePapiers(), envoyer(cible, valeur),
 *                         poserVariable(nom, valeur), maintenant(), journal
 * @returns {Promise<number>} the exit code
 */
export async function principal(argv, deps = {}) {
  const journal = deps.journal ?? ((ligne) => console.log(ligne));
  const echec = (raison) => {
    journal(`poser-secret : ÉCHEC, ${raison} : rien n'est envoyé.`);
    return 1;
  };
  const cible = CIBLES[argv[0] ?? ""];
  const attendu = argv[0] === "rotation" ? 1 : 3;
  if (cible === undefined || argv.length !== attendu || (argv[0] === "vercel" && argv[1] !== "--fin")) {
    journal(USAGE);
    return 1;
  }
  const poser = deps.envoyer ?? envoyer;

  if (argv[0] === "rotation") {
    const cle = (deps.lireCle ?? lireCle)();
    if (!formeDeLaCle(cle)) return echec("la clé du robot est absente ou n'a pas la forme d'une clé privée");
    const erreur = poser(cible, cle);
    if (erreur !== null) {
      journal(`poser-secret : ÉCHEC, ${erreur}.`);
      return 1;
    }
    journal(`poser-secret : écrit (${cible.nom}, environnement ${cible.environnement}).`);
    return 0;
  }

  // The end of the token first, before the clipboard is even read: a wrong flag leaves everything where it was.
  const fin = finDuJeton(argv[2], (deps.maintenant ?? (() => new Date()))());
  if (fin === null) return echec("la fin du jeton doit être « aucune » ou une date à venir, sous la forme AAAA-MM-JJ");
  const jeton = jetonDuPressePapiers((deps.lirePressePapiers ?? lirePressePapiers)());
  if (jeton === null) return echec("le presse-papiers ne contient pas un jeton (une seule ligne, sans espace)");
  if (ressembleAUnAutreService(jeton)) {
    return echec("le presse-papiers contient un jeton qui commence comme celui d'un autre service que Vercel");
  }
  const erreur = poser(cible, jeton);
  if (erreur !== null) {
    journal(`poser-secret : ÉCHEC, ${erreur}.`);
    return 1;
  }
  const erreurVariable = (deps.poserVariable ?? poserVariable)(VARIABLE_FIN, fin);
  if (erreurVariable !== null) {
    journal(
      `poser-secret : ÉCHEC, le secret ${cible.nom} est posé, mais la variable ${VARIABLE_FIN} ne l'est pas (${erreurVariable}) : relance la même commande ; le presse-papiers n'est pas vidé.`,
    );
    return 1;
  }
  (deps.viderPressePapiers ?? viderPressePapiers)();
  journal(
    `poser-secret : écrit (${cible.nom}, environnement ${cible.environnement}) et la variable ${VARIABLE_FIN} (${fin}) ; le presse-papiers est vidé.`,
  );
  return 0;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  principal(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    () => {
      console.error("poser-secret : ÉCHEC, erreur inattendue : rien n'est envoyé.");
      process.exitCode = 1;
    },
  );
}
