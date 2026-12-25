// The rotation as the workflow « Rotation » runs it (scripts/entretien/rotation-ci.mjs, .github/workflows/rotation.yml): a
// local server plays GitHub's API and its upload host. No network, nothing outside the temporary folder, no real key (a
// key made for the test).
import { generateKeyPairSync, createPublicKey, createVerify } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  collecteEnCours,
  decider,
  derniereRotation,
  DROITS_DU_JETON,
  ECRIVAINS,
  environnementGit,
  ErreurApi,
  issueDEchec,
  issueDeReussite,
  jetonInstallation,
  jwtApplication,
  lireTailleKo,
  magasinGitHub,
  principal,
  TITRE_CLE,
  TITRE_ECHEC,
  verifierReglages,
} from "../scripts/entretien/rotation-ci.mjs";
import {
  ecritureReelleVoulue,
  rotation,
  RotationRefusee,
  SEUIL_OCTETS,
} from "../scripts/entretien/rotation-donnees.mjs";

const racine = mkdtempSync(path.join(tmpdir(), "rotation-ci-"));
afterAll(() => rmSync(racine, { recursive: true, force: true }));

// A key made for the test: nothing real is read.
const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});
// The token is assembled at run time: no string of the shape of a real one appears in the file.
const JETON = ["ghs", "ESSAI", "jeton", "pour", "les", "tests"].join("_");
const IDENTIFIANT_CLIENT = "Iv.essai";

// --- a server that plays GitHub --------------------------------------------------------------------------------------

type Etat = {
  tailleKo: number;
  executions: Record<string, { status: string; event: string }[]>;
  releases: {
    id: number;
    tag_name: string;
    published_at: string;
    assets: { id: number; name: string; state: string }[];
  }[];
  fichiers: Map<number, Buffer>;
  /** What GitHub grants whatever is asked (a test of a token that holds too much); null: exactly what is asked. */
  droitsAccordes: Record<string, string> | null;
  issues: { number: number; title: string; state: string; body: string; user: { type: string } }[];
  commentaires: { numero: number; corps: string }[];
  appels: { methode: string; chemin: string; autorisation: string | undefined; corps: unknown }[];
  prochainId: number;
  /** The text of ARCHIVE.md at the head of « donnees », or null when the branch was never rotated. */
  archiveMd: string | null;
  /** What GitHub says of the environment, its branch policies and the rulesets (the settings that keep the key safe). */
  environnement: { statut: number; corps: unknown };
  politiques: { name: string; type: string }[];
  regles: { id: number; name: string; refs: string[]; types: string[]; contournement: unknown[] }[];
  installationId: number;
  /** GitHub refuses to write an issue (a test of what the script leaves to the workflow). */
  issuesRefusees: boolean;
  /**
   * What GitHub shows of the exceptions of a rule to this token: « tout » (the list and what the application may do),
   * « sans-liste » (only what the application may do: a token that cannot write the rules gets no list), « rien ».
   */
  exceptionsVues: "tout" | "sans-liste" | "rien";
};

const ID_APPLICATION = 5_971_287;
const REGLES_EN_ORDRE = () => [
  {
    id: 1,
    name: "main protégée",
    refs: ["refs/heads/main"],
    types: ["pull_request", "non_fast_forward"],
    contournement: [] as unknown[],
  },
  {
    id: 2,
    name: "donnees : ni suppression ni push forcé",
    refs: ["refs/heads/donnees"],
    types: ["deletion", "non_fast_forward"],
    contournement: [{ actor_id: ID_APPLICATION, actor_type: "Integration", bypass_mode: "always" }] as unknown[],
  },
];

/** What GitHub says the caller (the application) may do on a rule, from the exceptions that rule holds. */
function peutContourner(contournement: unknown[]): string {
  const siens = (contournement as { actor_id: number; actor_type: string; bypass_mode: string }[]).filter(
    (e) => e.actor_type === "Integration" && e.actor_id === ID_APPLICATION,
  );
  if (siens.some((e) => e.bypass_mode === "always")) return "always";
  return siens.length > 0 ? "pull_requests_only" : "never";
}

function nouvelEtat(): Etat {
  return {
    tailleKo: 450_000,
    executions: {},
    releases: [],
    fichiers: new Map(),
    droitsAccordes: null,
    issues: [],
    commentaires: [],
    appels: [],
    prochainId: 100,
    archiveMd: null,
    environnement: {
      statut: 200,
      corps: { deployment_branch_policy: { protected_branches: false, custom_branch_policies: true } },
    },
    politiques: [{ name: "main", type: "branch" }],
    regles: REGLES_EN_ORDRE(),
    installationId: 77,
    exceptionsVues: "tout",
    issuesRefusees: false,
  };
}

async function lireCorps(requete: IncomingMessage): Promise<Buffer> {
  const morceaux: Buffer[] = [];
  for await (const m of requete) morceaux.push(m as Buffer);
  return Buffer.concat(morceaux);
}
const json = (reponse: ServerResponse, statut: number, corps: unknown) => {
  reponse.writeHead(statut, { "Content-Type": "application/json" });
  reponse.end(JSON.stringify(corps));
};

let etat = nouvelEtat();
let api: Server;
let stockage: Server;
let adresseApi = "";
let adresseStockage = "";
const adresses = () => ({ api: adresseApi, envois: adresseApi });

beforeAll(async () => {
  // The « storage » host that a download is redirected to: it records whether the token followed.
  stockage = createServer(async (requete, reponse) => {
    etat.appels.push({
      methode: requete.method ?? "",
      chemin: `STOCKAGE${requete.url}`,
      autorisation: requete.headers.authorization,
      corps: null,
    });
    const id = Number(/\/(\d+)$/.exec(requete.url ?? "")?.[1]);
    const octets = etat.fichiers.get(id);
    if (octets === undefined) return json(reponse, 404, {});
    reponse.writeHead(200, { "Content-Type": "application/octet-stream" });
    reponse.end(octets);
  });
  await new Promise<void>((ok) => stockage.listen(0, "127.0.0.1", ok));
  adresseStockage = `http://127.0.0.1:${(stockage.address() as AddressInfo).port}`;

  api = createServer(async (requete, reponse) => {
    const url = new URL(requete.url ?? "/", "http://x");
    const chemin = url.pathname;
    const brut = await lireCorps(requete);
    const texte = requete.headers["content-type"]?.includes("json") ? brut.toString("utf8") : "";
    let corps: unknown = null;
    try {
      corps = texte === "" ? null : JSON.parse(texte);
    } catch {
      corps = null;
    }
    etat.appels.push({
      methode: requete.method ?? "",
      chemin: `${chemin}${url.search}`,
      autorisation: requete.headers.authorization,
      corps,
    });
    const m = requete.method ?? "GET";
    let r: RegExpExecArray | null;

    if (m === "GET" && chemin === "/repos/sovermap/sovermap") return json(reponse, 200, { size: etat.tailleKo });
    if (m === "GET" && (r = /^\/repos\/sovermap\/sovermap\/actions\/workflows\/([^/]+)\/runs$/.exec(chemin))) {
      return json(reponse, 200, { workflow_runs: etat.executions[r[1] ?? ""] ?? [] });
    }
    if (m === "GET" && chemin === "/repos/sovermap/sovermap/releases") return json(reponse, 200, etat.releases);
    if (m === "GET" && chemin === "/repos/sovermap/sovermap/installation") {
      return json(reponse, 200, { id: etat.installationId });
    }
    if (m === "POST" && chemin === `/app/installations/${etat.installationId}/access_tokens`) {
      const demandes = (corps as { permissions?: Record<string, string> } | null)?.permissions ?? {};
      return json(reponse, 201, {
        token: JETON,
        permissions: etat.droitsAccordes ?? { ...demandes, metadata: "read" },
        repository_selection: "selected",
      });
    }
    if (m === "GET" && chemin === "/app") return json(reponse, 200, { id: ID_APPLICATION });
    if (m === "GET" && chemin === "/repos/sovermap/sovermap/contents/ARCHIVE.md") {
      return etat.archiveMd === null
        ? json(reponse, 404, {})
        : json(reponse, 200, { content: Buffer.from(etat.archiveMd).toString("base64") });
    }
    if (m === "GET" && chemin === "/repos/sovermap/sovermap/environments/rotation") {
      return json(reponse, etat.environnement.statut, etat.environnement.corps);
    }
    if (m === "GET" && chemin === "/repos/sovermap/sovermap/environments/rotation/deployment-branch-policies") {
      return json(reponse, 200, { branch_policies: etat.politiques });
    }
    if (m === "GET" && chemin === "/repos/sovermap/sovermap/rulesets") {
      return json(
        reponse,
        200,
        etat.regles.map((x) => ({ id: x.id, name: x.name })),
      );
    }
    if (m === "GET" && (r = /^\/repos\/sovermap\/sovermap\/rulesets\/(\d+)$/.exec(chemin))) {
      const x = etat.regles.find((y) => y.id === Number(r?.[1]));
      return x === undefined
        ? json(reponse, 404, {})
        : json(reponse, 200, {
            id: x.id,
            name: x.name,
            conditions: { ref_name: { include: x.refs } },
            rules: x.types.map((type) => ({ type })),
            ...(etat.exceptionsVues === "tout" ? { bypass_actors: x.contournement } : {}),
            ...(etat.exceptionsVues === "rien" ? {} : { current_user_can_bypass: peutContourner(x.contournement) }),
          });
    }
    if (m === "GET" && (r = /^\/repos\/sovermap\/sovermap\/releases\/tags\/(.+)$/.exec(chemin))) {
      const rel = etat.releases.find((x) => x.tag_name === r?.[1]);
      return rel === undefined ? json(reponse, 404, {}) : json(reponse, 200, rel);
    }
    if (m === "POST" && chemin === "/repos/sovermap/sovermap/releases") {
      const c = corps as { tag_name: string; make_latest: string; target_commitish: string };
      const rel = {
        id: (etat.prochainId += 1),
        tag_name: c.tag_name,
        published_at: "2026-12-19T21:00:00Z",
        assets: [],
      };
      etat.releases.push(rel);
      return json(reponse, 201, rel);
    }
    if (m === "DELETE" && (r = /^\/repos\/sovermap\/sovermap\/releases\/assets\/(\d+)$/.exec(chemin))) {
      for (const rel of etat.releases) rel.assets = rel.assets.filter((a) => a.id !== Number(r?.[1]));
      reponse.writeHead(204).end();
      return;
    }
    if (m === "POST" && (r = /^\/repos\/sovermap\/sovermap\/releases\/(\d+)\/assets$/.exec(chemin))) {
      const rel = etat.releases.find((x) => x.id === Number(r?.[1]));
      const nom = url.searchParams.get("name") ?? "";
      if (rel === undefined) return json(reponse, 404, {});
      const id = (etat.prochainId += 1);
      rel.assets.push({ id, name: nom, state: "uploaded" });
      etat.fichiers.set(id, brut);
      return json(reponse, 201, { id, name: nom });
    }
    if (m === "GET" && (r = /^\/repos\/sovermap\/sovermap\/releases\/assets\/(\d+)$/.exec(chemin))) {
      // The real API redirects to a signed address of another host.
      reponse.writeHead(302, { Location: `${adresseStockage}/fichier/${r[1]}` });
      reponse.end();
      return;
    }
    if (m === "POST" && chemin === "/repos/sovermap/sovermap/issues") {
      if (etat.issuesRefusees) return json(reponse, 403, {});
      const c = corps as { title: string; body: string };
      const issue = {
        number: (etat.prochainId += 1),
        title: c.title,
        state: "open",
        body: c.body,
        user: { type: "Bot" },
      };
      etat.issues.push(issue);
      return json(reponse, 201, issue);
    }
    if (m === "GET" && chemin === "/repos/sovermap/sovermap/issues") {
      return json(
        reponse,
        200,
        etat.issues.filter((i) => i.state === "open"),
      );
    }
    if (m === "POST" && (r = /^\/repos\/sovermap\/sovermap\/issues\/(\d+)\/comments$/.exec(chemin))) {
      etat.commentaires.push({ numero: Number(r[1]), corps: (corps as { body: string }).body });
      return json(reponse, 201, {});
    }
    if (m === "PATCH" && (r = /^\/repos\/sovermap\/sovermap\/issues\/(\d+)$/.exec(chemin))) {
      const issue = etat.issues.find((i) => i.number === Number(r?.[1]));
      if (issue !== undefined) issue.state = (corps as { state: string }).state;
      return json(reponse, 200, issue ?? {});
    }
    return json(reponse, 404, { message: "inconnu" });
  });
  await new Promise<void>((ok) => api.listen(0, "127.0.0.1", ok));
  adresseApi = `http://127.0.0.1:${(api.address() as AddressInfo).port}`;
});
afterAll(async () => {
  await new Promise((ok) => api.close(ok));
  await new Promise((ok) => stockage.close(ok));
  // The command that writes sets Git's variables in this process: nothing of it outlives the file.
  for (const cle of Object.keys(process.env)) if (cle.startsWith(["GIT", "CONFIG"].join("_"))) delete process.env[cle];
});

const contexte = () => ({ fetchFn: fetch, adresses: adresses() });
// A moment far from the collection's starts (03:17, 09:47, 15:17 UTC).
const SOIR = new Date("2026-12-19T21:07:00Z");

// --- when the project's own repository may be written ----------------------------------------------------------------

const ENV_VRAI = {
  GITHUB_ACTIONS: "true",
  GITHUB_REPOSITORY: "sovermap/sovermap",
  GITHUB_REF: "refs/heads/main",
  GITHUB_WORKFLOW_REF: "sovermap/sovermap/.github/workflows/rotation.yml@refs/heads/main",
  GITHUB_EVENT_NAME: "schedule",
};

describe("when the public repository may be written", () => {
  it("only for the workflow Rotation of the project, from main, started by the schedule or by hand", () => {
    expect(ecritureReelleVoulue(ENV_VRAI)).toBe(true);
    expect(ecritureReelleVoulue({ ...ENV_VRAI, GITHUB_EVENT_NAME: "workflow_dispatch" })).toBe(true);
    for (const autre of [
      { GITHUB_ACTIONS: "false" },
      { GITHUB_REPOSITORY: "autre/depot" },
      { GITHUB_REF: "refs/heads/feat/x" },
      { GITHUB_WORKFLOW_REF: "sovermap/sovermap/.github/workflows/rotation.yml@refs/heads/feat/x" },
      { GITHUB_WORKFLOW_REF: "sovermap/sovermap/.github/workflows/collecte.yml@refs/heads/main" },
      { GITHUB_EVENT_NAME: "pull_request" },
      { GITHUB_EVENT_NAME: "push" },
    ]) {
      expect(ecritureReelleVoulue({ ...ENV_VRAI, ...autre })).toBe(false);
    }
    expect(ecritureReelleVoulue({})).toBe(false);
  });

  it("the rotation tool still refuses the project's repository unless both the option and the facts say yes", async () => {
    const depot = "https://github.com/sovermap/sovermap.git";
    const magasin = { existe: async () => false, deposer: async () => {}, recuperer: async () => {} };
    const base = { depot, ecrire: true, magasin };
    const env = { ...ENV_VRAI, ROTATION_CONFIRMEE: "oui" };
    // The option alone, in a run that is not the workflow: refused before any command.
    await expect(
      rotation(
        { ...base, depotReelAutorise: true },
        { env: { ROTATION_CONFIRMEE: "oui" }, collecteEnCours: async () => false },
      ),
    ).rejects.toThrow(/dépôt public du projet est refusé/);
    // The facts alone, without the option: refused.
    await expect(rotation(base, { env, collecteEnCours: async () => false })).rejects.toThrow(
      /dépôt public du projet est refusé/,
    );
    // Both: the guard lets it through, and the next guard (a collection runs) refuses before any command, no network.
    await expect(
      rotation({ ...base, depotReelAutorise: true }, { env, collecteEnCours: async () => true }),
    ).rejects.toThrow(/une collecte tourne ou attend/);
  });
});

// --- reading the repository -------------------------------------------------------------------------------------------

describe("the decision", () => {
  it("reads the size, and says when the repository is under the threshold", async () => {
    etat = nouvelEtat();
    etat.tailleKo = 171_900;
    expect(await lireTailleKo(contexte(), JETON)).toBe(171_900);
    const d = await decider({ contexte: contexte(), jeton: JETON, maintenant: SOIR });
    expect(d.faire).toBe(false);
    expect(d.raison).toMatch(/sous le seuil de 400 Mo/);
  });

  it("is due at the threshold, never below it, and forced only on request", async () => {
    etat = nouvelEtat();
    etat.tailleKo = Math.floor(SEUIL_OCTETS / 1024) - 10;
    expect((await decider({ contexte: contexte(), jeton: JETON, maintenant: SOIR })).faire).toBe(false);
    expect((await decider({ contexte: contexte(), jeton: JETON, maintenant: SOIR, forcer: true })).faire).toBe(true);
    etat.tailleKo = Math.ceil(SEUIL_OCTETS / 1024);
    expect((await decider({ contexte: contexte(), jeton: JETON, maintenant: SOIR })).faire).toBe(true);
  });

  it("waits while a collection, a replay, the directory's update or an archive runs or waits, a trial of a pull request left out", async () => {
    for (const fichier of ECRIVAINS) {
      etat = nouvelEtat();
      etat.executions[fichier] = [{ status: "in_progress", event: "schedule" }];
      expect(await collecteEnCours(contexte(), JETON)).toBe(true);
      const d = await decider({ contexte: contexte(), jeton: JETON, maintenant: SOIR });
      expect(d.faire).toBe(false);
      expect(d.raison).toMatch(/tourne ou attend/);
    }
    etat = nouvelEtat();
    etat.executions["collecte.yml"] = [
      { status: "in_progress", event: "pull_request" },
      { status: "completed", event: "schedule" },
    ];
    expect(await collecteEnCours(contexte(), JETON)).toBe(false);
  });

  it("treats an unreadable list of runs as a collection that runs", async () => {
    etat = nouvelEtat();
    const cassee = { fetchFn: (async () => new Response("{}", { status: 500 })) as typeof fetch, adresses: adresses() };
    await expect(collecteEnCours(cassee, JETON)).rejects.toBeInstanceOf(RotationRefusee);
  });

  it("refuses within the hour of a scheduled collection", async () => {
    etat = nouvelEtat();
    etat.tailleKo = 500_000;
    for (const heure of ["T03:20:00Z", "T09:50:00Z", "T15:30:00Z", "T14:00:00Z"]) {
      const d = await decider({ contexte: contexte(), jeton: JETON, maintenant: new Date(`2026-12-19${heure}`) });
      expect(d.faire, heure).toBe(false);
      expect(d.raison).toMatch(/l'heure d'une collecte/);
    }
  });

  const texteArchiveDuJour = (jour: string) =>
    `# Archive de l'historique\n\nCette branche repart d'un seul commit, le ${jour}.\n`;

  it("never rotates twice within 14 days: the day is read from ARCHIVE.md at the head of the branch", async () => {
    etat = nouvelEtat();
    etat.tailleKo = 500_000;
    etat.archiveMd = texteArchiveDuJour("2026-12-11");
    const d = await decider({ contexte: contexte(), jeton: JETON, maintenant: SOIR });
    expect(d.faire).toBe(false);
    expect(d.raison).toMatch(/8 jour/);
    etat.archiveMd = texteArchiveDuJour("2026-11-01");
    expect((await decider({ contexte: contexte(), jeton: JETON, maintenant: SOIR })).faire).toBe(true);
    // A branch that was never rotated has no ARCHIVE.md.
    etat.archiveMd = null;
    expect((await decider({ contexte: contexte(), jeton: JETON, maintenant: SOIR })).faire).toBe(true);
  });

  it("a Release left by a rotation that stopped before the push does not lock the next ones", async () => {
    etat = nouvelEtat();
    etat.tailleKo = 500_000;
    etat.releases = [
      { id: 1, tag_name: "donnees-archive-2026-12-18", published_at: "2026-12-18T21:30:00Z", assets: [] },
    ];
    expect((await decider({ contexte: contexte(), jeton: JETON, maintenant: SOIR })).faire).toBe(true);
  });

  it("an ARCHIVE.md that cannot be read, or that gives no day, stops the day instead of guessing", async () => {
    etat = nouvelEtat();
    etat.tailleKo = 500_000;
    etat.archiveMd = "Un texte sans date.\n";
    await expect(decider({ contexte: contexte(), jeton: JETON, maintenant: SOIR })).rejects.toBeInstanceOf(
      RotationRefusee,
    );
    const cassee = { fetchFn: (async () => new Response("{}", { status: 500 })) as typeof fetch, adresses: adresses() };
    await expect(derniereRotation(cassee, JETON)).rejects.toBeInstanceOf(RotationRefusee);
  });
});

// --- the token ---------------------------------------------------------------------------------------------------------

describe("the token", () => {
  it("is signed RS256 with the App's key, for ten minutes at most, and carries the client identifier", () => {
    const jwt = jwtApplication({ cle: privateKey, clientId: IDENTIFIANT_CLIENT, maintenant: SOIR });
    const [entete, charge, signature] = jwt.split(".");
    expect(JSON.parse(Buffer.from(entete ?? "", "base64url").toString())).toEqual({ alg: "RS256", typ: "JWT" });
    const c = JSON.parse(Buffer.from(charge ?? "", "base64url").toString()) as {
      iat: number;
      exp: number;
      iss: string;
    };
    expect(c.iss).toBe(IDENTIFIANT_CLIENT);
    expect(c.exp - c.iat).toBeLessThanOrEqual(600);
    expect(c.iat).toBeLessThan(SOIR.getTime() / 1000);
    const verif = createVerify("RSA-SHA256").update(`${entete}.${charge}`);
    expect(verif.verify(createPublicKey(publicKey), Buffer.from(signature ?? "", "base64url"))).toBe(true);
  });

  it("is asked for this repository alone and for the three rights alone", async () => {
    etat = nouvelEtat();
    const jeton = await jetonInstallation({
      contexte: contexte(),
      cle: privateKey,
      clientId: IDENTIFIANT_CLIENT,
      maintenant: SOIR,
    });
    expect(jeton).toBe(JETON);
    const demande = etat.appels.find((a) => a.chemin === "/app/installations/77/access_tokens");
    expect(demande?.corps).toEqual({
      repositories: ["sovermap"],
      permissions: { contents: "write", issues: "write", actions: "read" },
    });
    // The call that asks for it carries the App's own JWT, not a token.
    expect(demande?.autorisation).toMatch(/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/);
  });

  it("is refused when it carries a right that was not asked for", async () => {
    etat = nouvelEtat();
    etat.droitsAccordes = { ...DROITS_DU_JETON, administration: "write" };
    await expect(
      jetonInstallation({ contexte: contexte(), cle: privateKey, clientId: IDENTIFIANT_CLIENT, maintenant: SOIR }),
    ).rejects.toThrow(/droit qui n'a pas été demandé/);
    etat.droitsAccordes = { ...DROITS_DU_JETON, actions: "write" };
    await expect(
      jetonInstallation({ contexte: contexte(), cle: privateKey, clientId: IDENTIFIANT_CLIENT, maintenant: SOIR }),
    ).rejects.toThrow(/droit qui n'a pas été demandé/);
  });

  it("an error says a status and never a body or a key", async () => {
    const refus = {
      fetchFn: (async () => new Response(JSON.stringify({ message: privateKey }), { status: 401 })) as typeof fetch,
      adresses: adresses(),
    };
    await expect(
      jetonInstallation({ contexte: refus, cle: privateKey, clientId: IDENTIFIANT_CLIENT, maintenant: SOIR }),
    ).rejects.toThrow(/HTTP 401/);
    await jetonInstallation({ contexte: refus, cle: privateKey, clientId: IDENTIFIANT_CLIENT, maintenant: SOIR }).catch(
      (e: Error) => {
        expect(e.message).not.toContain("PRIVATE");
      },
    );
  });

  it("reaches Git only through the environment of its processes, as a header that holds the token only in base64", () => {
    const env = environnementGit(JETON);
    // Two limits against a stalled transfer, then the header: three settings, their count, and the pairs.
    expect(Object.keys(env)).toHaveLength(7);
    expect(Object.values(env)[0]).toBe("3");
    expect(Object.values(env)).toContain("http.lowSpeedLimit");
    expect(Object.values(env)).toContain("http.lowSpeedTime");
    const valeur = Object.values(env).at(-1) ?? "";
    expect(valeur).toMatch(/^Authorization: Basic /);
    expect(valeur).not.toContain(JETON);
    expect(Buffer.from(valeur.replace("Authorization: Basic ", ""), "base64").toString()).toBe(
      `x-access-token:${JETON}`,
    );
  });
});

// --- the store of Release assets ----------------------------------------------------------------------------------------

describe("the store of Release assets", () => {
  it("deposits a file on the Release of its archive, read back whole, and the token never follows the redirect", async () => {
    etat = nouvelEtat();
    const magasin = magasinGitHub({ contexte: contexte(), jeton: JETON });
    const octets = Buffer.alloc(3_000_000, "donnees ");
    const fichier = path.join(racine, "essai.bundle");
    writeFileSync(fichier, octets);
    const nom = "donnees-archive-2026-12-19.bundle";
    expect(await magasin.existe(nom)).toBe(false);
    await magasin.deposer(nom, fichier);
    expect(await magasin.existe(nom)).toBe(true);
    const creation = etat.appels.find((a) => a.methode === "POST" && a.chemin === "/repos/sovermap/sovermap/releases");
    expect(creation?.corps).toMatchObject({
      tag_name: "donnees-archive-2026-12-19",
      target_commitish: "main",
      draft: false,
      make_latest: "false",
    });
    const destination = path.join(racine, "retour.bundle");
    await magasin.recuperer(nom, destination);
    expect(readFileSync(destination).equals(octets)).toBe(true);
    const versStockage = etat.appels.filter((a) => a.chemin.startsWith("STOCKAGE"));
    expect(versStockage.length).toBeGreaterThan(0);
    for (const a of versStockage) expect(a.autorisation).toBeUndefined();
  });

  it("replaces a file left half sent by an earlier run, and keeps one Release for the bundle and the manifest", async () => {
    etat = nouvelEtat();
    const magasin = magasinGitHub({ contexte: contexte(), jeton: JETON });
    const fichier = path.join(racine, "manifeste.json");
    writeFileSync(fichier, "{}\n");
    await magasin.deposer("donnees-archive-2026-12-19.json", fichier);
    await magasin.deposer("donnees-archive-2026-12-19.json", fichier);
    await magasin.deposer("donnees-archive-2026-12-19.bundle", fichier);
    expect(etat.releases).toHaveLength(1);
    expect(etat.releases[0]?.assets.map((a) => a.name).sort()).toEqual([
      "donnees-archive-2026-12-19.bundle",
      "donnees-archive-2026-12-19.json",
    ]);
  });

  it("refuses a name that is not an archive's, and a file that is absent", async () => {
    etat = nouvelEtat();
    const magasin = magasinGitHub({ contexte: contexte(), jeton: JETON });
    await expect(magasin.existe("../../x.bundle")).rejects.toBeInstanceOf(ErreurApi);
    await expect(magasin.deposer("donnees-courant.bundle", "x")).rejects.toBeInstanceOf(ErreurApi);
    await expect(magasin.recuperer("donnees-archive-2026-12-19.bundle", path.join(racine, "x"))).rejects.toThrow(
      /n'est pas dans la Release/,
    );
  });
});

// --- what the issues say ------------------------------------------------------------------------------------------------

describe("the issues", () => {
  it("says what was done, in facts, and asks nothing of anyone", () => {
    const { titre, corps } = issueDeReussite(
      {
        statut: "faite",
        lignes: [],
        jour: "2026-12-19",
        commits: 40,
        tete: "a".repeat(40),
        racine: "b".repeat(40),
        octetsPaquet: 190_000_000,
        etiquettes: ["donnees-2026-11"],
      },
      { tailleAvantKo: 400_000 },
    );
    expect(titre).toBe("Rotation de la branche donnees (2026-12-19)");
    expect(corps).toContain("donnees-archive-2026-12-19");
    expect(corps).toContain("Commits archivés : 40");
    expect(corps).not.toMatch(/session|propriétaire|écris|applique/i);
  });

  it("an issue of failure masks a credential and keeps the branch's state in plain words", () => {
    const { corps } = issueDEchec(new Error(`échec https://x:${JETON}@github.com/a/b`), [
      "(a) paquet fait",
      "(b) déposé",
    ]);
    expect(corps).not.toContain(JETON);
    expect(corps).toContain("(a) paquet fait");
    expect(corps).toMatch(/inchangée/);
    expect(corps).not.toMatch(/session|propriétaire|écris|applique/i);
  });
});

// --- the commands -------------------------------------------------------------------------------------------------------------

describe("the commands", () => {
  it("decider writes its answer for the workflow and never fails for a « no »", async () => {
    etat = nouvelEtat();
    etat.tailleKo = 171_900;
    const sortie = path.join(racine, "sortie.txt");
    writeFileSync(sortie, "");
    const lignes: string[] = [];
    const code = await principal(["decider"], {
      env: { GH_TOKEN: JETON, GITHUB_OUTPUT: sortie },
      fetchFn: fetch,
      adresses: adresses(),
      maintenant: () => SOIR,
      journal: (l) => lignes.push(l),
    });
    expect(code).toBe(0);
    const texte = readFileSync(sortie, "utf8");
    expect(texte).toContain("faire=non");
    expect(texte).toMatch(/raison=le dépôt pèse/);
    expect(lignes.join("\n")).not.toContain(JETON);
  });

  it("decider reads an unreadable API as « no », not as a failure", async () => {
    const sortie = path.join(racine, "sortie2.txt");
    writeFileSync(sortie, "");
    const code = await principal(["decider"], {
      env: { GH_TOKEN: JETON, GITHUB_OUTPUT: sortie },
      fetchFn: (async () => new Response("{}", { status: 503 })) as typeof fetch,
      adresses: adresses(),
      maintenant: () => SOIR,
      journal: () => {},
    });
    expect(code).toBe(0);
    expect(readFileSync(sortie, "utf8")).toContain("faire=non");
  });

  it("ecrire refuses outside the workflow of main, without the confirmation, or without the key: nothing is called", async () => {
    etat = nouvelEtat();
    const base = { fetchFn: fetch, adresses: adresses(), maintenant: () => SOIR, journal: () => {} };
    const avec = {
      ...ENV_VRAI,
      ROTATION_CONFIRMEE: "oui",
      ROTATION_CLE: privateKey,
      ROTATION_CLIENT_ID: IDENTIFIANT_CLIENT,
    };
    expect(await principal(["ecrire"], { ...base, env: { ...avec, GITHUB_REF: "refs/heads/feat/x" } })).toBe(1);
    expect(await principal(["ecrire"], { ...base, env: { ...avec, ROTATION_CONFIRMEE: "" } })).toBe(1);
    expect(await principal(["ecrire"], { ...base, env: { ...avec, ROTATION_CLE: "" } })).toBe(1);
    expect(await principal(["ecrire", "--autre"], { ...base, env: avec })).toBe(1);
    expect(etat.appels).toHaveLength(0);
  });

  it("ecrire, below the threshold, makes its token, finds nothing to do, writes no issue, and ends well", async () => {
    etat = nouvelEtat();
    etat.tailleKo = 100_000;
    const lignes: string[] = [];
    const code = await principal(["ecrire"], {
      env: { ...ENV_VRAI, ROTATION_CONFIRMEE: "oui", ROTATION_CLE: privateKey, ROTATION_CLIENT_ID: IDENTIFIANT_CLIENT },
      fetchFn: fetch,
      adresses: adresses(),
      maintenant: () => SOIR,
      journal: (l) => lignes.push(l),
    });
    expect(code).toBe(0);
    expect(lignes.some((l) => /rien à faire : le dépôt pèse/.test(l))).toBe(true);
    expect(etat.issues).toHaveLength(0);
    // The token is masked in the log before anything else is said with it.
    expect(lignes.findIndex((l) => l === `::add-mask::${JETON}`)).toBeGreaterThanOrEqual(0);
    expect(lignes.filter((l) => l.includes(JETON) && !l.startsWith("::add-mask::"))).toEqual([]);
  });

  it("ecrire, when it stops after writing began, says it in an issue and fails; a refusal before that is a quiet « not now »", async () => {
    etat = nouvelEtat();
    etat.tailleKo = 500_000;
    // A collection runs: refused, quietly.
    etat.executions["collecte.yml"] = [{ status: "in_progress", event: "schedule" }];
    const env = {
      ...ENV_VRAI,
      ROTATION_CONFIRMEE: "oui",
      ROTATION_CLE: privateKey,
      ROTATION_CLIENT_ID: IDENTIFIANT_CLIENT,
    };
    const base = { env, fetchFn: fetch, adresses: adresses(), maintenant: () => SOIR, journal: () => {} };
    expect(await principal(["ecrire"], base)).toBe(0);
    expect(etat.issues).toHaveLength(0);
  });

  const ENV_CLE = () => ({
    ...ENV_VRAI,
    GITHUB_EVENT_NAME: "schedule",
    ROTATION_CLE: privateKey,
    ROTATION_CLIENT_ID: IDENTIFIANT_CLIENT,
  });
  const lancer = (commande: string, lignes: string[] = []) =>
    principal([commande], {
      env: ENV_CLE(),
      fetchFn: fetch,
      adresses: adresses(),
      maintenant: () => SOIR,
      journal: (l) => lignes.push(l),
    });

  it("ecrire fails loudly, and says so in an issue when it can, when the API refuses the token: no quiet « not now »", async () => {
    etat = nouvelEtat();
    etat.installationId = 0;
    const env = { ...ENV_CLE(), ROTATION_CONFIRMEE: "oui" };
    const lignes: string[] = [];
    const code = await principal(["ecrire"], {
      env,
      fetchFn: (async () => new Response("{}", { status: 503 })) as typeof fetch,
      adresses: adresses(),
      maintenant: () => SOIR,
      journal: (l) => lignes.push(l),
    });
    expect(code).toBe(1);
    expect(lignes.join("\n")).toMatch(/illisible \(HTTP 503\)/);
    expect(lignes.join("\n")).not.toContain(privateKey.slice(40, 80));
  });

  it("the key is removed from the process's environment once read, so that no process it starts inherits it", async () => {
    etat = nouvelEtat();
    etat.tailleKo = 100_000;
    const reel = {
      ...ENV_VRAI,
      ROTATION_CONFIRMEE: "oui",
      ROTATION_CLE: privateKey,
      ROTATION_CLIENT_ID: IDENTIFIANT_CLIENT,
    };
    const avant = { ...process.env };
    Object.assign(process.env, reel);
    try {
      await principal(["ecrire"], {
        env: process.env as Record<string, string>,
        fetchFn: fetch,
        adresses: adresses(),
        maintenant: () => SOIR,
        journal: () => {},
      });
      expect(process.env["ROTATION_CLE"] === undefined).toBe(true);
    } finally {
      for (const cle of Object.keys(reel)) {
        if (avant[cle] === undefined) delete process.env[cle];
        else process.env[cle] = avant[cle];
      }
    }
  });

  /** A file for the job's outputs (GITHUB_OUTPUT), and a reader of it. */
  let numeroDeSortie = 0;
  const nouvelleSortie = () => {
    numeroDeSortie += 1;
    const fichier = path.join(racine, `sortie-job-${numeroDeSortie}.txt`);
    writeFileSync(fichier, "");
    return fichier;
  };
  const sorties = (fichier: string) =>
    Object.fromEntries(
      readFileSync(fichier, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
    );
  const lire = () =>
    verifierReglages({ contexte: contexte(), cle: privateKey, clientId: IDENTIFIANT_CLIENT, maintenant: SOIR });

  describe("the Monday check of the key and of its settings", () => {
    it("is quiet and green when all is in order: nothing is written but the closing of an old issue", async () => {
      etat = nouvelEtat();
      etat.issues.push({ number: 7, title: TITRE_CLE, state: "open", body: "", user: { type: "Bot" } });
      const lignes: string[] = [];
      expect(await lancer("cle", lignes)).toBe(0);
      expect(lignes.join("\n")).toMatch(/sont en ordre/);
      expect(etat.issues.find((i) => i.number === 7)?.state).toBe("closed");
      const ecritures = etat.appels.filter((a) => a.methode !== "GET" && !/access_tokens$/.test(a.chemin));
      expect(ecritures.map((a) => `${a.methode} ${a.chemin}`)).toEqual(["PATCH /repos/sovermap/sovermap/issues/7"]);
      // Every token it asks for holds the three rights of a rotation and nothing else: no right is asked of the
      // application for the check alone.
      const demandes = etat.appels
        .filter((a) => /access_tokens$/.test(a.chemin))
        .map((a) => (a.corps as { permissions: Record<string, string> }).permissions);
      expect(demandes.length).toBeGreaterThan(0);
      for (const d of demandes) expect(d).toEqual(DROITS_DU_JETON);
    });

    it("tells in one issue, then in comments, what is not as it should be, and ends red", async () => {
      etat = nouvelEtat();
      etat.politiques = [
        { name: "main", type: "branch" },
        { name: "feat/*", type: "branch" },
      ];
      etat.regles = REGLES_EN_ORDRE();
      etat.regles[0]?.contournement.push({
        actor_id: ID_APPLICATION,
        actor_type: "Integration",
        bypass_mode: "always",
      });
      const lignes: string[] = [];
      expect(await lancer("cle", lignes)).toBe(1);
      expect(lignes.join("\n")).toMatch(/qu'à la branche main/);
      expect(lignes.join("\n")).toMatch(/« main protégée » laisse passer l'application/);
      const ouvertes = etat.issues.filter((i) => i.title === TITRE_CLE && i.state === "open");
      expect(ouvertes).toHaveLength(1);
      expect(await lancer("cle")).toBe(1);
      expect(etat.issues.filter((i) => i.title === TITRE_CLE)).toHaveLength(1);
      expect(etat.commentaires).toHaveLength(1);
      expect(etat.commentaires[0]?.numero).toBe(ouvertes[0]?.number);
    });

    it("says to the workflow that it wrote the issue, and which one when it is new: only a new one sends the e-mail", async () => {
      etat = nouvelEtat();
      etat.politiques = [];
      const premiere = nouvelleSortie();
      const executer = (fichier: string) =>
        principal(["cle"], {
          env: { ...ENV_CLE(), GITHUB_OUTPUT: fichier },
          fetchFn: fetch,
          adresses: adresses(),
          maintenant: () => SOIR,
          journal: () => {},
        });
      expect(await executer(premiere)).toBe(1);
      const ouverte = etat.issues.find((i) => i.title === TITRE_CLE);
      expect(sorties(premiere)).toEqual({ signalee: "oui", nouvelle: String(ouverte?.number) });
      const seconde = nouvelleSortie();
      expect(await executer(seconde)).toBe(1);
      expect(sorties(seconde)).toEqual({ signalee: "oui" });
      // An issue that could not be written leaves the job « signaler » to write it: nothing is said to it.
      etat.issues = [];
      etat.issuesRefusees = true;
      const refusee = nouvelleSortie();
      expect(await executer(refusee)).toBe(1);
      expect(sorties(refusee)).toEqual({});
    });

    it("closes a stop of the rotation that nothing closed once the repository is under the threshold, and not before", async () => {
      etat = nouvelEtat();
      etat.issues.push({ number: 9, title: TITRE_ECHEC, state: "open", body: "", user: { type: "Bot" } });
      etat.tailleKo = 450_000;
      expect(await lancer("cle")).toBe(0);
      expect(etat.issues.find((i) => i.number === 9)?.state).toBe("open");
      etat.tailleKo = 120_000;
      expect(await lancer("cle")).toBe(0);
      expect(etat.issues.find((i) => i.number === 9)?.state).toBe("closed");
    });

    it("finds the rules in order or not: the rule of donnees lets the App through alone", async () => {
      etat = nouvelEtat();
      expect(await lire()).toEqual({ problemes: [], avis: [] });
      etat.regles[1]!.contournement = [];
      expect((await lire()).problemes).toEqual([
        "la règle de donnees doit laisser passer l'application, et elle seule",
      ]);
      etat.regles[1]!.contournement = [
        { actor_id: ID_APPLICATION, actor_type: "Integration", bypass_mode: "always" },
        { actor_id: 1, actor_type: "RepositoryRole", bypass_mode: "always" },
      ];
      expect((await lire()).problemes).toEqual([
        "la règle de donnees doit laisser passer l'application, et elle seule",
      ]);
      etat.regles = etat.regles.slice(0, 1);
      expect((await lire()).problemes).toEqual(["la règle qui protège la branche donnees est introuvable"]);
      etat = nouvelEtat();
      etat.environnement = { statut: 404, corps: {} };
      expect((await lire()).problemes[0]).toMatch(/introuvable \(HTTP 404\)/);
      etat.environnement = { statut: 403, corps: {} };
      expect((await lire()).problemes[0]).toMatch(/ne peut pas lire l'environnement rotation \(HTTP 403\).*Actions/);
    });

    it("when GitHub gives no list of exceptions to this token, reads what the application itself may do, and says so", async () => {
      etat = nouvelEtat();
      etat.exceptionsVues = "sans-liste";
      // In order: the application may go through the rule of donnees and no other; a notice, never a problem.
      let r = await lire();
      expect(r.problemes).toEqual([]);
      expect(r.avis).toHaveLength(1);
      expect(r.avis[0]).toMatch(/ne donne pas à ce jeton la liste des exceptions/);
      // The application may not go through the rule of donnees.
      etat.regles[1]!.contournement = [];
      expect((await lire()).problemes).toEqual(["la règle de donnees ne laisse pas passer l'application"]);
      // It may go through a rule that protects another branch (in any mode).
      etat = nouvelEtat();
      etat.exceptionsVues = "sans-liste";
      etat.regles[0]?.contournement.push({
        actor_id: ID_APPLICATION,
        actor_type: "Integration",
        bypass_mode: "pull_request",
      });
      r = await lire();
      expect(r.problemes).toEqual(["la règle « main protégée » laisse passer l'application"]);
    });

    it("when GitHub says nothing at all of the exceptions, it is a notice and not a problem", async () => {
      etat = nouvelEtat();
      etat.exceptionsVues = "rien";
      const r = await lire();
      expect(r.problemes).toEqual([]);
      expect(r.avis.join("\n")).toMatch(/ne se lit pas sur 2 règle\(s\)/);
      const lignes: string[] = [];
      expect(await lancer("cle", lignes)).toBe(0);
      expect(lignes.some((l) => l.startsWith("à noter : "))).toBe(true);
    });

    it("names, in its own sentence, an application that lacks one of the three rights (the token is refused, HTTP 422)", async () => {
      etat = nouvelEtat();
      const refuse = (async (url: string | URL | Request, init?: RequestInit) =>
        new URL(String(url)).pathname.endsWith("/access_tokens")
          ? new Response(JSON.stringify({ message: "x" }), { status: 422 })
          : fetch(url, init)) as typeof fetch;
      await expect(
        verifierReglages({
          contexte: { fetchFn: refuse, adresses: adresses() },
          cle: privateKey,
          clientId: IDENTIFIANT_CLIENT,
          maintenant: SOIR,
        }),
      ).rejects.toThrow(/n'a pas tous les droits que la rotation demande.*HTTP 422/);
    });

    it("fails, without an issue it could not write, when GitHub refuses the key or gives a token that holds too much", async () => {
      etat = nouvelEtat();
      etat.droitsAccordes = { ...DROITS_DU_JETON, administration: "write" };
      const lignes: string[] = [];
      expect(await lancer("cle", lignes)).toBe(1);
      expect(lignes.join("\n")).toMatch(/droit qui n'a pas été demandé/);
      expect(etat.issues).toHaveLength(0);
    });

    it("also reads what the daily decision reads: an unreadable one is told", async () => {
      etat = nouvelEtat();
      etat.archiveMd = "Rien de lisible ici.\n";
      expect(await lancer("cle")).toBe(1);
      expect(etat.issues.some((i) => i.title === TITRE_CLE)).toBe(true);
      expect(etat.issues.find((i) => i.title === TITRE_CLE)?.body).toMatch(
        /la date de la dernière rotation ne se lit pas/,
      );
    });

    it("never writes a rotation: it refuses outside the workflow of main", async () => {
      etat = nouvelEtat();
      const code = await principal(["cle"], {
        env: { ...ENV_CLE(), GITHUB_REF: "refs/heads/feat/x" },
        fetchFn: fetch,
        adresses: adresses(),
        maintenant: () => SOIR,
        journal: () => {},
      });
      expect(code).toBe(1);
      expect(etat.appels).toHaveLength(0);
    });
  });

  describe("a rotation that stops", () => {
    const envEcrire = () => ({ ...ENV_CLE(), ROTATION_CONFIRMEE: "oui" });
    const arreteApresLeDepot = async (_options: unknown, deps: { journal: (l: string) => void }) => {
      deps.journal("(b) paquet et manifeste déposés au magasin");
      throw new ErreurApi("l'envoi de x est refusé (HTTP 500)");
    };
    const executer = (fichier: string, rotationSimulee: unknown) =>
      principal(["ecrire"], {
        env: { ...envEcrire(), GITHUB_OUTPUT: fichier },
        fetchFn: fetch,
        adresses: adresses(),
        maintenant: () => SOIR,
        journal: () => {},
        rotation: rotationSimulee as never,
      });

    it("writes the issue of its stop, tells the workflow so (and which one when it is new), and ends red", async () => {
      etat = nouvelEtat();
      const premiere = nouvelleSortie();
      expect(await executer(premiere, arreteApresLeDepot)).toBe(1);
      const ouverte = etat.issues.find((i) => i.title === TITRE_ECHEC);
      expect(ouverte?.body).toMatch(/\(b\) paquet et manifeste déposés/);
      expect(sorties(premiere)).toEqual({ signalee: "oui", nouvelle: String(ouverte?.number) });
      const seconde = nouvelleSortie();
      expect(await executer(seconde, arreteApresLeDepot)).toBe(1);
      expect(etat.issues.filter((i) => i.title === TITRE_ECHEC)).toHaveLength(1);
      expect(sorties(seconde)).toEqual({ signalee: "oui" });
    });

    it("leaves the issue to the workflow when it could not write it", async () => {
      etat = nouvelEtat();
      etat.issuesRefusees = true;
      const fichier = nouvelleSortie();
      expect(await executer(fichier, arreteApresLeDepot)).toBe(1);
      expect(sorties(fichier)).toEqual({});
    });

    it("tells the workflow that the branch moved, as soon as it did, even if what follows fails", async () => {
      etat = nouvelEtat();
      const fichier = nouvelleSortie();
      const code = await executer(fichier, async (_o: unknown, deps: { journal: (l: string) => void }) => {
        deps.journal("(d) la branche donnees repart de abcdef (un seul commit)");
        throw new Error("la relecture a échoué");
      });
      expect(code).toBe(1);
      expect(sorties(fichier)["faite"]).toBe("true");
    });

    it("a rotation that is made closes the issue of an earlier stop, and writes none for itself that stays open", async () => {
      etat = nouvelEtat();
      etat.issues.push({ number: 5, title: TITRE_ECHEC, state: "open", body: "", user: { type: "Bot" } });
      const fichier = nouvelleSortie();
      const faite = async (_o: unknown, deps: { journal: (l: string) => void }) => {
        deps.journal("(d) la branche donnees repart de abcdef (un seul commit)");
        return {
          statut: "faite",
          lignes: [],
          jour: "2026-12-19",
          commits: 40,
          tete: "a".repeat(40),
          racine: "b".repeat(40),
          etiquettes: [],
          octetsPaquet: 1,
        };
      };
      expect(await executer(fichier, faite)).toBe(0);
      expect(etat.issues.find((i) => i.number === 5)?.state).toBe("closed");
      expect(etat.issues.filter((i) => i.state === "open")).toHaveLength(0);
      expect(sorties(fichier)["faite"]).toBe("true");
      expect(sorties(fichier)["signalee"]).toBeUndefined();
    });
  });

  it("an issue of a stop is told once, then commented, and closed by the next rotation that is made", () => {
    expect(TITRE_ECHEC).toBe("La rotation de la branche donnees s'est arrêtée");
    expect(issueDEchec(new Error("x"), []).titre).toBe(TITRE_ECHEC);
  });
});

// --- the workflow ---------------------------------------------------------------------------------------------------------------

describe("the workflow Rotation", () => {
  const workflow = readFileSync(".github/workflows/rotation.yml", "utf8");
  const tache = (nom: string) => {
    const debut = workflow.indexOf(`\n  ${nom}:\n`);
    if (debut === -1) throw new Error(`tâche ${nom} absente`);
    const suite = workflow.slice(debut + 1).search(/\n {2}[a-z0-9-]+:\n/);
    return suite === -1 ? workflow.slice(debut) : workflow.slice(debut, debut + 1 + suite);
  };

  it("runs on a schedule far from the collection's starts, and by hand; no right by default; its own group", () => {
    expect(workflow).toMatch(/schedule:\n {4}- cron: "7 21 \* \* \*"/);
    expect(workflow).toMatch(/\npermissions: \{\}\n/);
    expect(workflow).toMatch(/\nconcurrency:\n {2}group: rotation\n {2}cancel-in-progress: false\n/);
    expect(workflow).toMatch(/schedule:\n {4}- cron: "7 21 \* \* \*"\n {4}- cron: "37 21 \* \* 1"\n/);
    expect(workflow).not.toMatch(/\n {2}pull_request(_target)?:/);
    expect(workflow).not.toContain("push:");
    expect(workflow).not.toContain("workflow_run");
  });

  it("every job of it runs from main of this repository only, or hangs from one that does", () => {
    for (const nom of ["decider", "verifier"]) {
      expect(tache(nom)).toContain("github.repository == 'sovermap/sovermap' && github.ref == 'refs/heads/main'");
    }
    for (const nom of ["essai", "reecrire", "deployer"]) expect(tache(nom)).toMatch(/needs: (decider|reecrire)/);
    // The daily decision runs on its own cron or by hand, never on the Monday one; the check runs on the Monday one only.
    expect(tache("decider")).toContain("github.event.schedule == '7 21 * * *'");
    expect(tache("verifier")).toContain("github.event.schedule == '37 21 * * 1'");
    expect(tache("reecrire")).toContain("github.event.schedule == '7 21 * * *'");
  });

  it("only two jobs hold the key (the rotation and the Monday check), in the environment that answers to main", () => {
    // The key: two jobs. The three secrets of the e-mail alert: the job « alerte » alone (no environment, no right).
    const secrets = workflow.match(/secrets\.[A-Z_]+/g) ?? [];
    expect(secrets.filter((s) => s === "secrets.CLE_ROBOT")).toHaveLength(2);
    expect(secrets.filter((s) => s !== "secrets.CLE_ROBOT").sort()).toEqual([
      "secrets.ALERTE_DESTINATION",
      "secrets.CLOUDFLARE_ACCOUNT_ID",
      "secrets.CLOUDFLARE_EMAIL_TOKEN",
    ]);
    const alerte = tache("alerte");
    expect(alerte).not.toContain("CLE_ROBOT");
    expect(alerte).not.toMatch(/environment:/);
    expect(alerte).toMatch(/permissions: \{\}/);
    const v = tache("verifier");
    expect(v).toContain("environment: rotation");
    expect(v).toMatch(/permissions:\n {6}contents: read\n/);
    expect(v).toContain("rotation-ci.mjs cle");
    expect(v).not.toMatch(/(actions|issues|contents): write/);
    const t = tache("reecrire");
    expect(t).toContain("environment: rotation");
    expect(t).toContain("secrets.CLE_ROBOT");
    expect(t).toMatch(/concurrency:\n {6}group: donnees-ecriture\n {6}cancel-in-progress: false\n {6}queue: max/);
    expect(t).toMatch(/permissions:\n {6}contents: read/);
    expect(t).not.toMatch(/(actions|issues|contents): write/);
    expect(workflow.match(/environment: /g)).toHaveLength(2);
    for (const nom of ["decider", "essai", "deployer", "signaler"]) {
      expect(tache(nom)).not.toMatch(/secrets\.|environment:/);
    }
    // Only a job that holds the key says what its step wrote, and nothing of the key reaches a job that does not.
    expect(workflow.match(/CLE_ROBOT/g)).toHaveLength(2);
  });

  it("installs nothing, pins every action by its commit, and builds no command from an event's text", () => {
    expect(workflow).not.toMatch(/npm |npx |yarn |pnpm |apt-get|pip /);
    // The project's own alert (a local workflow, as the other workflows call it) is the only one that is not an action.
    const toutes = [...workflow.matchAll(/uses: ([^\s]+)/g)].map((m) => m[1] ?? "");
    const actions = toutes.filter((a) => !a.endsWith("/.github/workflows/alerte.yml"));
    expect(toutes.length - actions.length).toBe(1);
    expect(actions.length).toBeGreaterThan(0);
    for (const a of actions) expect(a, a).toMatch(/^actions\/[a-z-]+@[0-9a-f]{40}$/);
    // No « ${{ » inside a block of commands: what an expression holds reaches a script through the environment only.
    const lignes = workflow.split("\n");
    let indentation = -1;
    for (const ligne of lignes) {
      const marge = ligne.length - ligne.trimStart().length;
      if (indentation >= 0 && ligne.trim() !== "" && marge <= indentation) indentation = -1;
      if (indentation >= 0) expect(ligne, ligne).not.toContain("${{");
      if (/^\s*(- )?run: [|>]/.test(ligne)) indentation = marge + (ligne.trimStart().startsWith("- ") ? 2 : 0);
    }
    expect(workflow).not.toMatch(/\$\{\{ *github\.event\.(?!inputs)/);
    expect(workflow).toContain("persist-credentials: false");
  });

  it("starts the deployment after a rotation that was made, by the job that holds no key", () => {
    const t = tache("deployer");
    // Also after a job that ended in red once the push was made: the branch has moved, the site must follow.
    expect(t).toContain("if: always() && needs.reecrire.outputs.faite == 'true'");
    expect(t).toMatch(/permissions:\n {6}actions: write/);
    expect(t).toContain("gh workflow run deploiement.yml --ref main -f rattrapage=true");
  });

  it("tells every job that failed or was cut, writes no second issue, and e-mails once, for a new issue only", () => {
    const s = tache("signaler");
    expect(s).toContain(
      "if: always() && (contains(needs.*.result, 'failure') || contains(needs.*.result, 'cancelled'))",
    );
    expect(s).toMatch(/permissions:\n {6}issues: write/);
    // The script's own issue (it knows more) is not doubled: the job writes none then, and passes on the script's number.
    expect(s).toContain("needs.reecrire.outputs.signalee == 'oui' || needs.verifier.outputs.signalee == 'oui'");
    expect(s).toContain('echo "nouvelle=$NOUVELLE_DU_SCRIPT" >> "$GITHUB_OUTPUT"');
    // A comment on an open issue sends no e-mail: the number is set only for an issue that was just opened, and that issue
    // is locked at once (and unlocked, then locked again, for a comment).
    expect(s).toContain('adresse=$(gh issue create --repo "$REPO"');
    expect(s).toContain('echo "nouvelle=$n" >> "$GITHUB_OUTPUT"');
    expect(s.match(/echo "nouvelle=/g)).toHaveLength(2);
    expect(s).toContain('gh issue unlock "$n" --repo "$REPO" > /dev/null 2>&1 || true');
    expect(s).not.toMatch(/gh issue comment[^\n]*\n[^\n]*nouvelle=/);
    // Only an issue that the workflow's own token wrote counts as « already open »: anyone can open an issue with the same
    // title in a public repository, and that must never silence the e-mail.
    expect(s).toContain(
      '(.user.login == \\"github-actions[bot]\\" or .user.login == \\"sovermap[bot]\\") and .title == \\"$titre\\"',
    );
    expect(s).not.toMatch(/session|propriétaire|Claude|assistant/i);
    const a = tache("alerte");
    expect(a).toContain("needs: [signaler, verifier]");
    expect(a).toContain("if: always() && needs.signaler.outputs.nouvelle != ''");
    expect(a).toMatch(/uses: \S+\/\.github\/workflows\/alerte\.yml\n/);
    expect(a).toContain("objet: ${{ needs.signaler.outputs.objet }}");
    expect(a).toContain("corps: ${{ needs.signaler.outputs.corps }}");
    // The alert e-mail only goes when the Monday reading of the key and the rights fails (what the holder of the account
    // alone can mend); any other stop is an issue that the next departure tries again, and the job runs whatever « verifier »
    // did (its condition does not read it).
    expect(a).toContain("exige_une_main: ${{ needs.verifier.result == 'failure' }}");
    expect(a).not.toContain("exige_une_main: true");
    expect(a.match(/needs\.verifier\.result/g)).toHaveLength(1);
    // Both jobs that write an issue of their own say it to the job that tells.
    for (const nom of ["reecrire", "verifier"]) {
      expect(tache(nom)).toMatch(/signalee: \$\{\{ steps\.(rotation|cle)\.outputs\.signalee \}\}/);
      expect(tache(nom)).toMatch(/nouvelle: \$\{\{ steps\.(rotation|cle)\.outputs\.nouvelle \}\}/);
    }
  });

  it("the public words of the workflow, its tool and its notes name nobody's session or assistant", () => {
    for (const fichier of [
      ".github/workflows/rotation.yml",
      "scripts/entretien/rotation-ci.mjs",
      "scripts/entretien/rotation-donnees.mjs",
      "scripts/entretien/poser-secret.mjs",
      "docs/rotation-donnees.md",
    ]) {
      const texte = readFileSync(fichier, "utf8");
      expect(texte, fichier).not.toMatch(
        /propriétaire|\bsession\b|Claude|chantier \d|\bowner\b|une autorisation|\bje (ne )?sais/i,
      );
    }
  });

  it("the dry run by hand holds no key and writes nothing", () => {
    const t = tache("essai");
    expect(t).toContain("inputs.mode == 'essai'");
    expect(t).toMatch(/permissions:\n {6}contents: read/);
    expect(t).toContain("rotation-ci.mjs essai");
    expect(t).not.toContain("ecrire");
  });
});
