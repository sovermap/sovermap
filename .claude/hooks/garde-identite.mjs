// Claude Code `PreToolUse` hook: the guard of the robot's key and token, and of the public identity (MEGA C3, B.2).
// Generic: no name and no secret in this file. Exit 2 + a reason on stderr = the tool call is refused.
// Shell tools (Bash, PowerShell): the text of the command. File tools (Read, Edit, Write, Grep, Glob): their paths.
// A bug that throws exits 1, which Claude Code does not treat as a refusal: the guard never locks the session.
// A filter of a command's text is a tripwire, never a wall (the automatic security reviews of PR 17): a shell can
// always build a name it cannot see (a variable, a pattern). The boundary is elsewhere: no key is ever read or shown,
// the permission rules deny reading the keys' folders, and only the permitted scripts touch them.
import { realpathSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

const brut = await new Promise((resolve) => {
  let texte = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (morceau) => {
    texte += morceau;
  });
  process.stdin.on("end", () => resolve(texte));
  if (process.stdin.isTTY) resolve("");
});

function refuse(raison) {
  process.stderr.write(`garde-identite : refusé, ${raison}.\n`);
  process.exit(2);
}

let evenement;
try {
  evenement = JSON.parse(brut);
} catch {
  process.exit(0);
}
const outil = String(evenement?.tool_name ?? "");
const entree = evenement?.tool_input ?? {};
const cwd = typeof evenement?.cwd === "string" ? evenement.cwd : process.cwd();

// The new repository and the organisation, as a command names them.
const NOUVEAU = /(?:^|[^\w.-])(?:sovermap\/sovermap|orgs\/sovermap|users\/sovermap|github\.com[/:]sovermap\/)/i;

if (outil === "Bash" || outil === "PowerShell" || outil === "Monitor") {
  let reste = String(entree.command ?? "");
  // The three exact calls into the app folder (MEGA C3, B.2), then the three exact `git config` of the robot's helper.
  reste = reste.replace(/bash "\$USERPROFILE\/\.config\/sovermap-app\/ghs\.sh"(?=\s|$)/g, "ghs");
  reste = reste.replace(
    /node "\$USERPROFILE\/\.config\/sovermap-app\/jeton\.mjs" --statut(?=\s*(?:[;|&)\n]|$))/g,
    "jeton-statut",
  );
  reste = reste.replace(
    /bash "\$USERPROFILE\/\.config\/sovermap-app\/range-cle\.sh"(?: --rotation)?(?=\s*(?:[;|&)\n]|$))/g,
    "range-cle",
  );
  // The clock's App (the owner's point 05, (4), and authorization 18): its folder is named only by its own range-cle.sh,
  // as the robot's; its key is set by scripts/horloge/pose-cle.mjs, which names no folder.
  reste = reste.replace(
    /bash "\$USERPROFILE\/\.config\/sovermap-horloge\/range-cle\.sh"(?: --rotation)?(?=\s*(?:[;|&)\n]|$))/g,
    "range-cle-horloge",
  );
  // The personal account, for the old repository only (ancien.sh, MEGA C3, § 0.4).
  reste = reste.replace(/bash "\$USERPROFILE\/\.config\/sovermap-app\/ancien\.sh"(?=\s|$)/g, "⟦ancien⟧");
  for (const permise of [
    `git config credential.https://github.com/sovermap.helper ""`,
    `git config --add credential.https://github.com/sovermap.helper '!bash "$USERPROFILE/.config/sovermap-app/git-credential-sovermap.sh"'`,
    `git config credential.https://github.com/sovermap.useHttpPath true`,
  ]) {
    reste = reste.split(permise).join("git-config-permis");
  }

  const REGLES = [
    [/sovermap-app/i, "le dossier de l'application ne se nomme que dans ses appels permis"],
    // The clock's folder, in any form a shell could reach it (« ./ », « .. », a variable): any mention of its name but its
    // robot's identity, and any file pattern in .config (the automatic security review of PR 17).
    [/sovermap-horloge(?!\[bot\])/i, "le dossier de l'horloge ne se nomme que dans ses appels permis"],
    [/\.config[\\/]+[^\s"'\\/]*[*?[{]/i, "aucun motif de fichiers dans le dossier .config"],
    // A « sovermap-… » with a pattern (« ? », « * », « [ », « { »), wherever it stands: the web addresses alone are
    // taken out of the text before (an address's query is no pattern: the automatic security reviews of PR 17).
    [
      /sovermap-[^\s"'\\/]*(?:[*?{]|\[(?!bot\]))/i,
      "aucun motif de fichiers sur un dossier sovermap-*",
      "sans adresses",
    ],
    [
      /\b(?:cd|pushd|Set-Location|sl)\s+[^;&|\n]*\.config\b/i,
      "on n'entre pas dans le dossier .config : un nom relatif y contournerait les règles",
    ],
    // The Workers token is the whole Cloudflare account's, where another project lives (the owner's point 05, (4), iv):
    // the account's Workers are touched only by scripts/horloge/, which name the clock's Worker alone; a command that
    // names a Workers address is refused (a tripwire: an encoded or built address can still pass it, see the header).
    [/\bwrangler\b/i, "wrangler est interdit : l'horloge se déploie par scripts/horloge/, avec son seul jeton"],
    [
      /workers\/(?:scripts|services|dispatch|deployments|subdomain|account-settings)|api\.cloudflare\.com[^\s"']*\/workers\b/i,
      "les Workers du compte ne se touchent que par scripts/horloge/, jamais leur liste",
    ],
    [
      /(?:^|[^\w-])\.prive(?:[\\/]|\b)/i,
      "la liste des mots interdits ne s'affiche jamais : seuls les scripts la lisent",
    ],
    [/\.pem\b/i, "aucune commande ne nomme un fichier .pem"],
    [/git-credential-sovermap/i, "l'aide git du robot ne se lance que par git lui-même"],
    [/--brut\b/, "--brut ne sert qu'à ghs.sh et à l'aide git"],
    [/\bghs\s+auth\b/, "ghs auth est interdit"],
    [/\bgh\s+auth\b/, "gh auth est interdit"],
    [/--show-token\b/, "--show-token est interdit"],
    [
      /\bgit\b[^\n;|&]*\bcredential(?:-[\w-]+)?\s+(?:fill|approve|reject|get|store|erase)\b/i,
      "git credential est interdit",
    ],
    [/\b(?:ba|z|k|da)?sh\s+-[a-zA-Z]*x/, "une trace du shell afficherait le jeton"],
    [/\bset\s+-[a-zA-Z]*x/, "une trace du shell afficherait le jeton"],
    [/\bxtrace\b|\bSHELLOPTS\b|\bBASH_XTRACEFD\b|\bSet-PSDebug\b/i, "une trace du shell afficherait le jeton"],
    [
      /\b(?:GH_TOKEN|GITHUB_TOKEN|GH_ENTERPRISE_TOKEN)\s*=|\$env:(?:GH_TOKEN|GITHUB_TOKEN)\b/i,
      "un jeton ne se pose que dans ghs.sh",
    ],
    [
      /\bGH_DEBUG\b|\bGIT_TRACE_CURL\b|\bGIT_CURL_VERBOSE\b|\bGIT_TRACE_REDACT\b/,
      "une trace réseau afficherait le jeton",
    ],
    [
      /\bGIT_CONFIG_(?:COUNT|KEY_\d+|VALUE_\d+|PARAMETERS|GLOBAL|SYSTEM)\b/,
      "la configuration de git ne change pas par l'environnement",
    ],
    [
      /\bgit\b[^\n;|&]*\s-c\s+["']?(?:credential|core\.hookspath|core\.askpass|include)/i,
      "git -c ne change ni l'aide aux identifiants ni les crochets",
    ],
    [/--config-env\b/i, "git --config-env ne change ni l'aide aux identifiants ni les crochets"],
    [/\bgit\s+replace\b|info[\\/]grafts/i, "les remplacements d'objets de git tromperaient les garde-fous"],
    [/--no-verify\b/, "--no-verify est interdit"],
    [/https?:\/\/[^\s/@:]+:[^\s/@]+@/i, "un identifiant dans une adresse est interdit"],
  ];
  // The same rules on the text with its quotes and escapes taken out, as the shell reads it (« sove"rmap-ho"rloge »).
  const sansGuillemets = reste.replace(/["'`\\]/g, "");
  // The pattern rules, on the text without its web addresses (an address's query is no pattern of files).
  const sansAdresses = (texte) => texte.replace(/https?:\/\/[^\s"'`]+/gi, " ");
  for (const [motif, raison, mode] of REGLES) {
    const cible = mode === "sans adresses" ? sansAdresses : (t) => t;
    if (motif.test(cible(reste)) || motif.test(cible(sansGuillemets))) refuse(raison);
  }
  if (/\bfind\b[^\n;|&]*(?:~|\$HOME|\$USERPROFILE|\$env:USERPROFILE|\.config(?:[\\/\s"']|$))/i.test(sansGuillemets)) {
    refuse("aucune recherche de fichiers dans le dossier de l'utilisateur ni dans .config");
  }

  for (const morceau of reste.split(/[;\n|&]+/)) {
    const ecritureConfig =
      /\bgit\s+(?:-C\s+\S+\s+)?config\b/.test(morceau) &&
      /\b(?:credential\.|core\.hookspath)/i.test(morceau) &&
      !/\s(?:--get(?:-all|-regexp|-urlmatch)?|--list|-l)\b/.test(morceau);
    if (ecritureConfig)
      refuse("l'aide aux identifiants et les crochets de git ne changent que par les commandes permises");
    if (/(?:^|[\s(])gh\s/.test(morceau) && NOUVEAU.test(morceau))
      refuse("le nouveau dépôt et l'organisation passent par ghs");
  }
  // The personal account: only through ancien.sh, which aims at the old repository by default, from a folder that is no
  // Git repository (the third review of the first commit: a text filter never closes; this is a lock). Any other command
  // that touches gh's configuration or the target repository is refused, in any form.
  if (/GH_CONF|GH_REPO|\benv\s+(?:-\S+\s+)*-i\b|Env:GH_/i.test(reste)) {
    refuse("le compte personnel ne passe que par ancien.sh (l'ancien dépôt, jamais le nouveau)");
  }
  if (reste.includes("⟦ancien⟧") && (NOUVEAU.test(reste) || /graphql/i.test(reste))) {
    refuse("ancien.sh ne touche jamais le nouveau dépôt ni l'organisation");
  }
  process.exit(0);
}

if (["Read", "Edit", "Write", "Grep", "Glob"].includes(outil)) {
  const valeurs =
    outil === "Grep"
      ? [entree.path, entree.glob]
      : outil === "Glob"
        ? [entree.path, entree.pattern]
        : [entree.file_path];
  const norme = (p) => path.resolve(cwd, p).replace(/\\/g, "/").toLowerCase().replace(/\/+$/, "");
  // The real path, links and junctions followed, through the nearest folder that exists (the automatic security review
  // of PR 17); a path that cannot be read stays as written.
  const reel = (p) => {
    let tete = path.resolve(cwd, p);
    const reste = [];
    for (let i = 0; i < 64; i += 1) {
      try {
        return norme(path.join(realpathSync.native(tete), ...reste.reverse()));
      } catch {
        const parent = path.dirname(tete);
        if (parent === tete) break;
        reste.push(path.basename(tete));
        tete = parent;
      }
    }
    return norme(p);
  };
  const dossierHorloge = norme(path.join(homedir(), ".config", "sovermap-horloge"));
  for (const valeur of valeurs) {
    if (typeof valeur === "string" && /\.pem\b/i.test(valeur)) refuse("aucun outil ne touche un fichier .pem");
    // The clock's folder: by its name, or by its path once resolved (« ./ », « .. »: the automatic security review of
    // PR 17).
    if (typeof valeur === "string" && valeur !== "") {
      const dedans = (p) => p === dossierHorloge || p.startsWith(`${dossierHorloge}/`);
      if (/sovermap-horloge/i.test(valeur) || dedans(norme(valeur)) || dedans(reel(valeur))) {
        refuse("aucun outil ne touche le dossier de l'horloge");
      }
    }
    if (typeof valeur === "string" && outil !== "Glob" && /(?:^|[\\/])\.prive(?:[\\/]|$)/i.test(valeur)) {
      refuse("la liste des mots interdits ne s'affiche ni ne s'écrit à la main : seuls les scripts la lisent");
    }
  }
  if (outil === "Grep" || outil === "Glob") {
    const cible = norme(typeof entree.path === "string" && entree.path !== "" ? entree.path : cwd);
    for (const dossier of ["sovermap-app", "sovermap-horloge"]) {
      const dossierApp = norme(path.join(homedir(), ".config", dossier));
      if (cible === dossierApp || cible.startsWith(`${dossierApp}/`) || dossierApp.startsWith(`${cible}/`)) {
        refuse("aucune recherche dans le dossier d'une clé ni au-dessus");
      }
    }
  }
}
process.exit(0);
