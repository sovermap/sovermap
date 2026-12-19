// Puts one secret into the repository's settings by a pipe, from a place that only the account holder's own computer can reach.
// Run by hand from the repository's root; it prints « écrit » or the failure's reason, never a value, never a length.
//   node scripts/entretien/poser-secret.mjs rotation
//       the private key of the robot's application, read from its folder on this PC, becomes the secret CLE_ROBOT of the
//       environment « rotation » (the only one the workflow Rotation reads; docs/rotation-donnees.md, docs/robot.md).
//   node scripts/entretien/poser-secret.mjs vercel
//       the token copied to the clipboard becomes the secret VERCEL_TOKEN of the environment « production » (the one the
//       deployment reads). The token is first asked of Vercel who it is and whether it ever ends: a token with an end date is
//       refused, because the deployment would stop that day with nobody to renew it. The clipboard is emptied after.
// Nothing goes through an argument or a file: the value is read here and handed to the robot's tool (« ghs ») on its standard
// input. The robot's tool is the application sovermap, whose rights « Secrets » and « Environments » the account holder gave.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const DEPOT = "sovermap/sovermap";
const DOSSIER_ROBOT = path.join(homedir(), ".config", "sovermap-app");
const CIBLES = {
  rotation: { nom: "CLE_ROBOT", environnement: "rotation" },
  vercel: { nom: "VERCEL_TOKEN", environnement: "production" },
};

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

/** How the tokens of other well-known services begin: such a value is never sent to Vercel. */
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
 * What Vercel says of the token that asks: « fin » is its end date (null when it never ends), or « refus » when it is not
 * accepted. Only the status and the end date are kept.
 */
export async function questionnerVercel(fetchFn, jeton) {
  const reponse = await fetchFn("https://api.vercel.com/v5/user/tokens/current", {
    headers: { Authorization: `Bearer ${jeton}`, "User-Agent": "sovermap-poser-secret" },
    signal: AbortSignal.timeout(30_000),
  });
  if (reponse.status !== 200) return { refus: reponse.status };
  let json = null;
  try {
    json = await reponse.json();
  } catch {
    json = null;
  }
  const fin = json?.token?.expiresAt;
  if (json?.token === undefined) return { refus: 0 };
  return { fin: typeof fin === "number" ? new Date(fin).toISOString().slice(0, 10) : null };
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
 * The robot's tool writes the secret; nothing of its output is shown (it could echo what it was given). The value goes in
 * « input », which is the tool's standard input, and nowhere in the arguments. « lancer » is spawnSync (a test gives its own).
 */
export function envoyer({ nom, environnement }, valeur, lancer = spawnSync) {
  const envoi = lancer(
    "bash",
    [path.join(DOSSIER_ROBOT, "ghs.sh"), "secret", "set", nom, "--env", environnement, "-R", DEPOT],
    { input: valeur, encoding: "utf8" },
  );
  if (envoi.error !== undefined) return `l'outil n'a pas pu partir (${String(envoi.error.code ?? "erreur")})`;
  return envoi.status === 0 ? null : `l'envoi a rendu le code ${String(envoi.status)} (rien de la sortie n'est montré)`;
}

/**
 * @param {string[]} argv  « rotation » or « vercel »
 * @param {object} deps    lireCle(), lirePressePapiers(), viderPressePapiers(), envoyer(cible, valeur), fetchFn, journal
 * @returns {Promise<number>} the exit code
 */
export async function principal(argv, deps = {}) {
  const journal = deps.journal ?? ((ligne) => console.log(ligne));
  const cible = argv.length === 1 ? CIBLES[argv[0] ?? ""] : undefined;
  if (cible === undefined) {
    journal("poser-secret : usage : poser-secret.mjs rotation | vercel");
    return 1;
  }
  const poser = deps.envoyer ?? envoyer;
  const echec = (raison) => {
    journal(`poser-secret : ÉCHEC, ${raison} : rien n'est envoyé.`);
    return 1;
  };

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

  const jeton = jetonDuPressePapiers((deps.lirePressePapiers ?? lirePressePapiers)());
  if (jeton === null) return echec("le presse-papiers ne contient pas un jeton (une seule ligne, sans espace)");
  if (ressembleAUnAutreService(jeton)) {
    return echec("le presse-papiers contient un jeton qui commence comme celui d'un autre service que Vercel");
  }
  const reponse = await questionnerVercel(deps.fetchFn ?? fetch, jeton);
  if (reponse.refus !== undefined) {
    return echec(`Vercel n'accepte pas ce jeton (réponse ${String(reponse.refus)})`);
  }
  if (reponse.fin !== null) {
    return echec(
      `ce jeton finit le ${String(reponse.fin)} : refais-le avec la fin « No Expiration », puis recopie-le dans le presse-papiers`,
    );
  }
  const erreur = poser(cible, jeton);
  if (erreur !== null) {
    journal(`poser-secret : ÉCHEC, ${erreur}.`);
    return 1;
  }
  (deps.viderPressePapiers ?? viderPressePapiers)();
  journal(
    `poser-secret : écrit (${cible.nom}, environnement ${cible.environnement}) ; le jeton n'a pas de fin ; le presse-papiers est vidé.`,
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
