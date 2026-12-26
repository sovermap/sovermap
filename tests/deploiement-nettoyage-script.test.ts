// The cleaning's script itself (scripts/deploiement/nettoyer.mjs), run in a child process against a made-up Vercel: its
// fetch is replaced by a module preloaded with --import, which writes down every call. No network, no real token.
// The plan has its own tests (deploiement-nettoyage.test.ts); here, the script reads, plans, and really deletes.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

const DOSSIER = mkdtempSync(path.join(tmpdir(), "nettoyage-script-"));
afterAll(() => rmSync(DOSSIER, { recursive: true, force: true }));

const FAUX_VERCEL = `
import { appendFileSync } from "node:fs";
const jours = (n) => Date.now() - n * 86_400_000;
const production = (uid, age) => ({ uid, target: "production", state: "READY", readyState: "READY", created: jours(age), createdAt: jours(age), ready: jours(age) });
const liste = [production("dpl_c", 0.1), production("dpl_b", 1), production("dpl_a", 2), production("dpl_z", 3)];
globalThis.fetch = async (url, options = {}) => {
  const { pathname } = new URL(url);
  const methode = options.method ?? "GET";
  if (methode !== "GET") appendFileSync(process.env.APPELS, methode + " " + pathname + "\\n");
  const rend = (corps) => new Response(JSON.stringify(corps), { status: 200 });
  if (pathname.startsWith("/v9/projects/")) return rend({ name: "sovermap", id: "prj_essai", targets: { production: { id: "dpl_c" } } });
  if (pathname === "/v6/deployments") return rend({ deployments: liste, pagination: {} });
  if (pathname.endsWith("/aliases")) return rend({ aliases: [] });
  const d = liste.find((x) => pathname === "/v13/deployments/" + x.uid);
  if (d) return rend({ ...d, id: d.uid, projectId: "prj_essai", name: "sovermap", alias: [] });
  return new Response("{}", { status: 404 });
};
`;

function lancer(...options: string[]) {
  const faux = path.join(DOSSIER, "faux-vercel.mjs");
  const appels = path.join(DOSSIER, `appels-${options.join("")}.txt`);
  writeFileSync(faux, FAUX_VERCEL);
  writeFileSync(appels, "");
  const r = spawnSync(
    process.execPath,
    ["--import", pathToFileURL(faux).href, "scripts/deploiement/nettoyer.mjs", ...options],
    {
      encoding: "utf8",
      timeout: 60_000,
      env: {
        ...process.env,
        JETON_VERCEL: "essai",
        VERCEL_ORG_ID: "team_essai",
        VERCEL_PROJECT_ID: "prj_essai",
        APPELS: appels,
      },
    },
  );
  return {
    code: r.status,
    sortie: `${r.stdout}${r.stderr}`,
    appels: readFileSync(appels, "utf8").split("\n").filter(Boolean),
  };
}

describe("the cleaning's script (scripts/deploiement/nettoyer.mjs)", () => {
  it("deletes the older productions, the oldest first, and keeps the current one and the one before it", () => {
    const { code, sortie, appels } = lancer();
    expect(sortie).toContain("supprimés : 2");
    expect(appels).toEqual(["DELETE /v13/deployments/dpl_z", "DELETE /v13/deployments/dpl_a"]);
    expect(code).toBe(0);
  });

  it("deletes nothing with --essai, and refuses an option it does not know", () => {
    const essai = lancer("--essai");
    expect(essai.sortie).toContain("à supprimer : 2");
    expect(essai.appels).toEqual([]);
    const inconnue = lancer("--avant");
    expect(inconnue.code).toBe(2);
    expect(inconnue.appels).toEqual([]);
  });
});
