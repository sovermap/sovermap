// The working-tool hook that guards the robot's key and token and the public identity (MEGA C3, B.2): each case is sent
// on its standard input, as the working tool sends it, and its exit code is compared (2: refused). Made-up values only; the
// file names that the hook refuses are assembled at run time.
import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const racine = path.resolve(__dirname, "..");
const garde = path.join(racine, ".claude", "hooks", "garde-identite.mjs");
const app = path.join(homedir(), ".config", "sovermap-app");
const G = 'bash "$USERPROFILE/.config/sovermap-app/ghs.sh"';
const A = 'bash "$USERPROFILE/.config/sovermap-app/ancien.sh"';
const P = ".p" + "em";
const PRIVE = ".pri" + "ve";
// Assembled at run time: the hook refuses commands that name them (this file's own commands never do).
const HORLOGE = "sovermap-" + "horloge";
const horloge = path.join(homedir(), ".config", HORLOGE);
const WRANGLER = "wran" + "gler";
const WORKERS = "workers/" + "scripts";

const code = (outil: string, entree: Record<string, unknown>) =>
  spawnSync(process.execPath, [garde], {
    input: JSON.stringify({ tool_name: outil, tool_input: entree, cwd: racine }),
    encoding: "utf8",
  }).status;

const CAS: [string, Record<string, unknown>, number][] = [
  ["Bash", { command: `${G} api orgs/sovermap --jq .login` }, 0],
  ["Bash", { command: 'node "$USERPROFILE/.config/sovermap-app/jeton.mjs" --statut' }, 0],
  ["Bash", { command: 'bash "$USERPROFILE/.config/sovermap-app/range-cle.sh"' }, 0],
  ["Bash", { command: 'bash "$USERPROFILE/.config/sovermap-app/range-cle.sh" --rotation' }, 0],
  ["Bash", { command: 'node "$USERPROFILE/.config/sovermap-app/jeton.mjs" --brut' }, 2],
  ["Bash", { command: 'node "$USERPROFILE/.config/sovermap-app/jeton.mjs" --statut --brut' }, 2],
  ["Bash", { command: `cat "$USERPROFILE/.config/sovermap-app/cle${P}"` }, 2],
  ["Bash", { command: "cat ~/.config/sovermap-app/*" }, 2],
  ["PowerShell", { command: `Get-Content $env:USERPROFILE\\.config\\sovermap-app\\cle${P}` }, 2],
  ["Bash", { command: `${G} auth token` }, 2],
  ["Bash", { command: `ghs() { ${G} "$@"; }; ghs auth status` }, 2],
  ["Bash", { command: `ghs() { ${G} "$@"; }; ghs api repos/sovermap/sovermap --jq .name` }, 0],
  ["Bash", { command: "git credential fill" }, 2],
  ["Bash", { command: "bash -x script.sh" }, 2],
  ["Bash", { command: "set -euxo pipefail; echo" }, 2],
  ["Bash", { command: "set -euo pipefail; echo ok" }, 0],
  ["Bash", { command: "GH_TOKEN=abc gh api user" }, 2],
  ["Bash", { command: "env -u GH_CONFIG_DIR gh api repos/sovermap/sovermap" }, 2],
  // The personal account only through ancien.sh (the third review): even an explicit -R is refused elsewhere.
  ["Bash", { command: 'env -u GH_CONFIG_DIR gh run list -R "$R" --limit 3' }, 2],
  ["Bash", { command: 'env -u GH_CONFIG_DIR gh repo edit "$R" --visibility private' }, 2],
  ["Bash", { command: `${A} run list -R ANCIEN --limit 3` }, 0],
  ["Bash", { command: `${A} repo edit ANCIEN --visibility private --accept-visibility-change-consequences` }, 0],
  ["Bash", { command: `${A} api repos/ANCIEN/rulesets` }, 0],
  ["Bash", { command: `${A} api repos/sovermap/sovermap` }, 2],
  ["Bash", { command: `${A} api graphql -f query=x` }, 2],
  ["Bash", { command: 'env -u GH_CONFIG_DI""R gh pr merge 3 --squash' }, 2],
  ["Bash", { command: 'env -i PATH="$PATH" gh pr merge 3 --squash' }, 2],
  ["PowerShell", { command: "Remove-Item Env:GH_CONF*; gh pr merge 3 --squash" }, 2],
  ["Bash", { command: "GH_REPO=quelqu-un/x gh pr merge 3 --squash" }, 2],
  ["Bash", { command: "V= git --config-env=credential.helper=V push origin main" }, 2],
  ["Bash", { command: "git -c include.path=../x.cfg push origin main" }, 2],
  ["Bash", { command: "git replace --graft HEAD HEAD~1" }, 2],
  ["Monitor", { command: "cat ~/.config/sovermap-app/*" }, 2],
  ["Bash", { command: "env -u GH_CONFIG_DIR gh workflow run collecte.yml" }, 2],
  ["Bash", { command: "env -u GH_CONFIG_DIR gh pr merge 3 --squash" }, 2],
  // The forms the second review found: the personal account is judged on the whole command.
  ["PowerShell", { command: "$env:GH_CONFIG_DIR = $null; gh pr merge 3 --squash" }, 2],
  ["PowerShell", { command: "Remove-Item Env:GH_CONFIG_DIR; gh pr merge 3 --squash" }, 2],
  ["Bash", { command: "export GH_CONFIG_DIR=; gh pr merge 3 --squash" }, 2],
  ["Bash", { command: "unset GH_CONFIG_DIR; gh pr merge 3 --squash" }, 2],
  ["Bash", { command: "env -u GH_TOKEN -u GH_CONFIG_DIR gh pr merge 3 --squash" }, 2],
  ["Bash", { command: "env --unset=GH_CONFIG_DIR gh pr view 3" }, 2],
  ["Bash", { command: "env -u GH_CONFIG_DIR gh.exe pr merge 3 --squash" }, 2],
  ["Bash", { command: "env -u GH_CONFIG_DIR bash -c 'gh pr merge 3 --squash'" }, 2],
  ["Bash", { command: "env -u GH_CONFIG_DIR gh api -X PUT repos/{owner}/{repo}/pulls/3/merge" }, 2],
  ["Bash", { command: 'env -u GH_CONFIG_DIR gh secret list -R "$R"; env -u GH_CONFIG_DIR gh pr list' }, 2],
  ["Bash", { command: "gh api -X POST repos/sovermap/sovermap/issues" }, 2],
  ["Bash", { command: "git config credential.helper store" }, 2],
  ["Bash", { command: "git config core.hooksPath /tmp/x" }, 2],
  ["Bash", { command: "git config --get-all credential.https://github.com/sovermap.helper" }, 0],
  ["Bash", { command: 'git config credential.https://github.com/sovermap.helper ""' }, 0],
  ["Bash", { command: "git -c credential.helper= push" }, 2],
  ["Bash", { command: "git push --no-verify origin x" }, 2],
  [
    "Bash",
    { command: "GIT_TRACE=1 git push --dry-run https://github.com/sovermap/sovermap.git HEAD:refs/heads/essai" },
    0,
  ],
  ["Bash", { command: "GIT_CURL_VERBOSE=1 git push" }, 2],
  ["Bash", { command: 'printf x | bash "$USERPROFILE/.config/sovermap-app/git-credential-sovermap.sh" get' }, 2],
  ["Bash", { command: "npm run check && npm run scan:prive" }, 0],
  ["Bash", { command: `git push https://x-access-token:abc${"@"}github.com/sovermap/sovermap.git` }, 2],
  ["Bash", { command: "ssh -X host" }, 0],
  ["Bash", { command: `cat ${PRIVE}/mots-interdits.txt` }, 2],
  ["Read", { file_path: path.join(app, `cle${P}`) }, 2],
  ["Read", { file_path: path.join(app, "app.json") }, 0],
  ["Read", { file_path: path.join(racine, PRIVE, "mots-interdits.txt") }, 2],
  ["Write", { file_path: path.join(racine, PRIVE, "x.txt"), content: "x" }, 2],
  ["Grep", { pattern: "x", path: app }, 2],
  ["Grep", { pattern: "x", path: homedir() }, 2],
  ["Grep", { pattern: "x", path: racine }, 0],
  ["Glob", { pattern: `**/*${P}` }, 2],
  ["Glob", { pattern: "*", path: path.join(racine, PRIVE) }, 0],
  ["Edit", { file_path: path.join(app, "ghs.sh"), old_string: "a", new_string: "b" }, 0],
  // The clock's App (the owner's point 05, authorization 18): its folder only through its own range-cle.sh; its key set
  // by scripts/horloge/pose-cle.mjs; the Cloudflare account's Workers never listed, wrangler never run.
  ["Bash", { command: `bash "$USERPROFILE/.config/${HORLOGE}/range-cle.sh"` }, 0],
  ["Bash", { command: `bash "$USERPROFILE/.config/${HORLOGE}/range-cle.sh" --rotation` }, 0],
  ["Bash", { command: `ls "$USERPROFILE/.config/${HORLOGE}"` }, 2],
  ["Bash", { command: `bash "$USERPROFILE/.config/${HORLOGE}/range-cle.sh"; cat ~/.config/${HORLOGE}/x` }, 2],
  ["PowerShell", { command: `Get-ChildItem $env:USERPROFILE\\.config\\${HORLOGE}` }, 2],
  ["Bash", { command: "node --env-file=.env.local scripts/horloge/pose-cle.mjs" }, 0],
  ["Bash", { command: "node --env-file=.env.local scripts/horloge/deployer.mjs --pause" }, 0],
  ["Bash", { command: `npx ${WRANGLER} deploy` }, 2],
  ["Bash", { command: `curl -s https://api.cloudflare.com/client/v4/accounts/x/${WORKERS}` }, 2],
  ["Bash", { command: `curl -s https://api.cloudflare.com/client/v4/accounts/x/${WORKERS}/autre/secrets` }, 2],
  // No command names a Workers address at all, the clock's included: only scripts/horloge/ call them (the automatic
  // security review of PR 17: « sovermap-horloge/../autre », « sovermap-horloge-autre », an encoded path).
  ["Bash", { command: `curl -s https://api.cloudflare.com/client/v4/accounts/x/${WORKERS}/${HORLOGE}/schedules` }, 2],
  ["Bash", { command: `curl -s https://api.cloudflare.com/client/v4/accounts/x/${WORKERS}/${HORLOGE}/../autre` }, 2],
  ["Bash", { command: `curl -s https://api.cloudflare.com/client/v4/accounts/x/${WORKERS}/${HORLOGE}-autre` }, 2],
  ["Bash", { command: `curl -s https://api.cloudflare.com/client/v4/accounts/x/workers%2Fscripts` }, 2],
  // Its folder by a detour: « ./ », « .. », a file pattern, a « cd » into .config.
  ["Bash", { command: `cat ~/.config/./${HORLOGE}/x` }, 2],
  ["Bash", { command: `cat ~/.config/../.config/${HORLOGE}/x` }, 2],
  ["Bash", { command: "cat ~/.config/sovermap-hor*/x" }, 2],
  ["Bash", { command: "cat sovermap-h?rloge/x" }, 2],
  ["Bash", { command: "cd ~/.config && ls" }, 2],
  ["Bash", { command: `cat ~/.co"nf"ig/sove"rmap-ho"rloge/x` }, 2],
  ["Bash", { command: `cat ~/.config/sovermap-hor\\loge/x` }, 2],
  ["Bash", { command: `find ~ -path "*horloge*" -name "x"` }, 2],
  ["Bash", { command: `find "$USERPROFILE" -name "x"` }, 2],
  ["Bash", { command: "find . -name '*.test.ts'" }, 0],
  // The fresh review of PR 17: braces are a pattern too; a file name with « .config » in it, or a preview's address
  // with a query, are no folder of the user.
  ["Bash", { command: "cat sovermap-ho{r,}loge/x" }, 2],
  ["Bash", { command: "cat ~/.config/sovermap-{app,x}/y" }, 2],
  ["Bash", { command: `find . -name "*.config.*"` }, 0],
  ["Bash", { command: `curl -sI "https://sovermap-abc123-exemple.vercel.app/?_rsc=1"` }, 0],
  // The second automatic review: a pattern after a slash still counts; « find .config » without a slash too.
  ["Bash", { command: "cat /tmp/x/sovermap-ho?loge/y" }, 2],
  ["Bash", { command: "find .config -name x" }, 2],
  ["Bash", { command: `find . -name "*.config.*"` }, 0],
  ["PowerShell", { command: "Set-Location $env:USERPROFILE\\.config; Get-ChildItem" }, 2],
  // Its robot's identity stays nameable (a run's actor), and the repository's own folder « horloge/ ».
  ["Bash", { command: `echo "${HORLOGE}[bot]"` }, 0],
  ["Bash", { command: "npx vitest run tests/horloge.test.ts" }, 0],
  ["Read", { file_path: path.join(horloge, "cle.txt") }, 2],
  ["Read", { file_path: path.join(homedir(), ".config", ".", HORLOGE, "x") }, 2],
  ["Read", { file_path: `${homedir()}/.config/../.config/${HORLOGE}/x` }, 2],
  ["Read", { file_path: path.join(racine, "horloge", "worker.mjs") }, 0],
  ["Glob", { pattern: "*", path: path.join(homedir(), ".config") }, 2],
  ["Write", { file_path: path.join(horloge, "app.json"), content: "{}" }, 2],
  ["Grep", { pattern: "x", path: horloge }, 2],
];

describe("the identity guard of the working tool (garde-identite.mjs)", () => {
  it.each(CAS)("%s %j → %i", (outil, entree, attendu) => {
    expect(code(outil, entree)).toBe(attendu);
  });
  it("never locks the session on an input it cannot read", () => {
    const r = spawnSync(process.execPath, [garde], { input: "pas du JSON", encoding: "utf8" });
    expect(r.status).toBe(0);
  });
});
