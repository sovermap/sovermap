// The clock (the owner's point 05, (4)): its table equals the « cron » lines of the workflows; its guards never start a
// second measurement in a day, never an archive after the 1st's collection; it cancels only a late scheduled run it
// already replaced; it writes once a day at most; and one turn, against a made-up GitHub, signs its token and starts
// what GitHub skipped. No network: fetch is replaced.
import { generateKeyPairSync, verify } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  aAnnuler,
  alerteGithub,
  alerteVieille,
  aRelancer,
  dernierDepart,
  type Execution,
  HORAIRES,
  tombe,
} from "../horloge/horaires.mjs";
import { tour } from "../horloge/worker.mjs";

const H = 3_600_000;
const M = 60_000;
const jour = (j: number, h: number, m = 0) => Date.UTC(2026, 11, j, h, m);
let prochain = 1;
const run = (r: Partial<Execution> & { cree: number }): Execution => ({
  id: prochain++,
  evenement: "schedule",
  statut: "completed",
  conclusion: "success",
  parHorloge: false,
  ...r,
});
const executions = (o: Record<string, Execution[]>) => new Map(Object.entries(o));
type Envoi = (message: {
  to: string;
  from: { email: string; name: string };
  subject: string;
  text: string;
}) => Promise<{
  messageId: string;
}>;

describe("the clock's table", () => {
  const fichiers = readdirSync(".github/workflows").filter((f) => f.endsWith(".yml"));
  const cronsDe = (texte: string) => [...texte.matchAll(/^\s*-\s*cron:\s*"([^"]+)"/gm)].map((m) => m[1]);

  it("equals the « cron » lines of the workflows, each workflow that has one, and no other", () => {
    const planifies = fichiers.filter((f) => cronsDe(readFileSync(`.github/workflows/${f}`, "utf8")).length > 0);
    expect(HORAIRES.map((h) => h.fichier).sort()).toEqual(planifies.sort());
    for (const h of HORAIRES) {
      const texte = readFileSync(`.github/workflows/${h.fichier}`, "utf8");
      expect(h.crons, h.fichier).toEqual(cronsDe(texte));
      // It starts only what can be started by hand, and sends only inputs the workflow declares.
      expect(h.relance, h.fichier).toBe(/^\s*workflow_dispatch:/m.test(texte));
      for (const entree of Object.keys(h.entrees ?? {}))
        expect(texte, h.fichier).toMatch(new RegExp(`^\\s{6}${entree}:`, "m"));
    }
  });

  it("reads « cron » lines as GitHub does, in UTC", () => {
    expect(tombe("41 */6 * * *", jour(2, 6, 41))).toBe(true);
    expect(tombe("41 */6 * * *", jour(2, 7, 41))).toBe(false);
    expect(tombe("13 0 1 * *", jour(1, 0, 13))).toBe(true);
    expect(tombe("13 0 1 * *", jour(2, 0, 13))).toBe(false);
    // 30/11/2026 is a Monday.
    expect(tombe("23 13 * * 1", Date.UTC(2026, 10, 30, 13, 23))).toBe(true);
    expect(dernierDepart(["17 3 * * *", "47 9 * * *"], jour(2, 9, 0))).toBe(jour(2, 3, 17));
  });
});

describe("the runs it starts again", () => {
  const fichiersDe = (r: { fichier: string }[]) => r.map((x) => x.fichier);

  it("starts the collection GitHub skipped, 45 minutes after its time, from « main », as the schedule would", () => {
    const r = aRelancer(jour(2, 4, 5), executions({ "collecte.yml": [run({ cree: jour(1, 5, 46) })] }));
    expect(r).toContainEqual({ fichier: "collecte.yml", depart: jour(2, 3, 17), entrees: {} });
    // Not before 45 minutes: GitHub is often late.
    expect(fichiersDe(aRelancer(jour(2, 3, 55), executions({})))).not.toContain("collecte.yml");
  });

  it("never starts a second measurement in a day, nor one while one runs or waits", () => {
    const fait = executions({ "collecte.yml": [run({ cree: jour(2, 3, 20) })] });
    expect(fichiersDe(aRelancer(jour(2, 10, 35), fait))).not.toContain("collecte.yml");
    const enCours = executions({
      "collecte.yml": [run({ cree: jour(2, 2, 0), statut: "in_progress", conclusion: null })],
    });
    expect(fichiersDe(aRelancer(jour(2, 4, 5), enCours))).not.toContain("collecte.yml");
    const enAttente = executions({
      "collecte.yml": [run({ cree: jour(2, 3, 30), statut: "queued", conclusion: null })],
    });
    expect(fichiersDe(aRelancer(jour(2, 10, 35), enAttente))).not.toContain("collecte.yml");
    // The rule itself: a run today that ended well, or that runs, is the day's measurement.
    expect(fichiersDe(aRelancer(jour(2, 16, 5), fait))).not.toContain("collecte.yml");
  });

  it("starts the day's second chance when the first collection failed and GitHub skipped the next", () => {
    const echec = executions({ "collecte.yml": [run({ cree: jour(2, 3, 20), conclusion: "failure" })] });
    expect(aRelancer(jour(2, 10, 35), echec)).toContainEqual({
      fichier: "collecte.yml",
      depart: jour(2, 9, 47),
      entrees: {},
    });
  });

  it("never counts a pull request's trial: it neither covers a time nor makes the day done", () => {
    const essai = executions({
      "collecte.yml": [
        run({ cree: jour(2, 3, 30), evenement: "pull_request" }),
        run({ cree: jour(2, 3, 40), evenement: "pull_request", statut: "in_progress", conclusion: null }),
      ],
    });
    expect(fichiersDe(aRelancer(jour(2, 4, 5), essai))).toContain("collecte.yml");
  });

  it("leaves a time older than five hours to its next turn", () => {
    expect(fichiersDe(aRelancer(jour(2, 8, 30), executions({})))).not.toContain("collecte.yml");
  });

  it("starts the monthly archive only on the 1st, and only before that day's collection has started", () => {
    expect(fichiersDe(aRelancer(jour(1, 0, 59), executions({})))).toContain("archives.yml");
    const collecteDuPremier = executions({
      "collecte.yml": [run({ cree: jour(1, 0, 40), statut: "in_progress", conclusion: null })],
    });
    expect(fichiersDe(aRelancer(jour(1, 0, 59), collecteDuPremier))).not.toContain("archives.yml");
    // Even a collection that failed: the published state may already be the new month's.
    const echoue = executions({ "collecte.yml": [run({ cree: jour(1, 0, 30), conclusion: "failure" })] });
    expect(fichiersDe(aRelancer(jour(1, 0, 59), echoue))).not.toContain("archives.yml");
    expect(fichiersDe(aRelancer(jour(2, 0, 59), executions({})))).not.toContain("archives.yml");
  });

  it("starts the daily deployment as its schedule would (deploying only if the production lags), and never Scorecard", () => {
    const r = aRelancer(jour(2, 20, 10), executions({}));
    expect(r).toContainEqual({ fichier: "deploiement.yml", depart: jour(2, 19, 23), entrees: { rattrapage: "true" } });
    expect(fichiersDe(aRelancer(Date.UTC(2026, 11, 6, 14, 30), executions({})))).not.toContain("scorecard.yml");
  });
});

describe("the late runs it cancels", () => {
  it("cancels GitHub's late run of a time the clock already started again, while the clock's run did not fail", () => {
    const relance = run({
      cree: jour(2, 4, 2),
      evenement: "workflow_dispatch",
      parHorloge: true,
      statut: "in_progress",
      conclusion: null,
    });
    const tardif = run({ cree: jour(2, 5, 46), statut: "queued", conclusion: null });
    expect(aAnnuler(executions({ "collecte.yml": [tardif, relance] }))).toEqual([
      { fichier: "collecte.yml", id: tardif.id },
    ]);
  });

  it("keeps it when the clock's run failed, when no clock's run exists, or when it was for another time", () => {
    const tardif = run({ cree: jour(2, 5, 46), statut: "queued", conclusion: null });
    const echec = run({ cree: jour(2, 4, 2), evenement: "workflow_dispatch", parHorloge: true, conclusion: "failure" });
    expect(aAnnuler(executions({ "collecte.yml": [tardif, echec] }))).toEqual([]);
    expect(aAnnuler(executions({ "collecte.yml": [tardif] }))).toEqual([]);
    const parLaMain = run({
      cree: jour(2, 4, 2),
      evenement: "workflow_dispatch",
      parHorloge: false,
      statut: "in_progress",
      conclusion: null,
    });
    expect(aAnnuler(executions({ "collecte.yml": [tardif, parLaMain] }))).toEqual([]);
    const autreDepart = run({
      cree: jour(2, 10, 32),
      evenement: "workflow_dispatch",
      parHorloge: true,
      statut: "in_progress",
      conclusion: null,
    });
    expect(aAnnuler(executions({ "collecte.yml": [tardif, autreDepart] }))).toEqual([]);
  });
});

describe("its e-mails", () => {
  const fin = jour(1, 10, 2);

  it("say the data's age once a day, from 36 hours on", () => {
    expect(alerteVieille(fin + 35 * H, fin)).toBe(false);
    expect(alerteVieille(fin + 36 * H, fin)).toBe(true);
    expect(alerteVieille(fin + 36 * H + 15 * M, fin)).toBe(false);
    expect(alerteVieille(fin + 60 * H + 5 * M, fin)).toBe(true);
    expect(alerteVieille(fin + 60 * H + 20 * M, fin)).toBe(false);
    expect(alerteVieille(fin + 40 * H, null)).toBe(false);
    // Exactly one turn of 15 minutes a day writes.
    let ecrits = 0;
    for (let t = fin + 36 * H; t < fin + 60 * H; t += 15 * M) if (alerteVieille(t, fin)) ecrits += 1;
    expect(ecrits).toBe(1);
  });

  it("say that GitHub cannot be read once a day, at 07:00 UTC", () => {
    expect(alerteGithub(jour(2, 7, 0))).toBe(true);
    expect(alerteGithub(jour(2, 7, 15))).toBe(false);
    expect(alerteGithub(jour(2, 8, 0))).toBe(false);
  });
});

describe("one turn against a made-up GitHub", () => {
  afterEach(() => vi.unstubAllGlobals());
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const cle = privateKey.export({ type: "pkcs8", format: "pem" }).toString();

  function github(runs: Record<string, unknown[]>, finCollecte: string) {
    const appels: { methode: string; adresse: string; corps?: unknown }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (adresse: string, init: RequestInit = {}) => {
        const methode = init.method ?? "GET";
        const corps = typeof init.body === "string" ? JSON.parse(init.body) : undefined;
        appels.push({ methode, adresse, corps });
        const entetes = new Headers(init.headers);
        if (adresse.endsWith("/app/installations/42/access_tokens")) {
          const [tete, charge, signature] = (entetes.get("Authorization") ?? "").replace("Bearer ", "").split(".");
          const valide = verify(
            "sha256",
            Buffer.from(`${tete}.${charge}`),
            publicKey,
            Buffer.from(signature ?? "", "base64url"),
          );
          const contenu = JSON.parse(Buffer.from(charge ?? "", "base64url").toString());
          if (!valide || contenu.iss !== "client-exemple") return new Response("{}", { status: 401 });
          return new Response(JSON.stringify({ token: "jeton-exemple" }), { status: 201 });
        }
        if (adresse.startsWith("https://raw.githubusercontent.com/")) {
          return new Response(JSON.stringify({ collecte: { fin: finCollecte } }), { status: 200 });
        }
        expect(entetes.get("Authorization")).toBe("Bearer jeton-exemple");
        const liste = /\/actions\/workflows\/([a-z-]+\.yml)\/runs\?/.exec(adresse);
        if (liste) {
          expect(decodeURIComponent(adresse)).toMatch(/created=>=\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z/);
          return new Response(JSON.stringify({ workflow_runs: runs[liste[1] ?? ""] ?? [] }), { status: 200 });
        }
        if (/\/dispatches$/.test(adresse)) return new Response(null, { status: 204 });
        if (/\/cancel$/.test(adresse)) return new Response(null, { status: 202 });
        return new Response("{}", { status: 404 });
      }),
    );
    return appels;
  }
  const env = (send = vi.fn<Envoi>(async () => ({ messageId: "m" }))) => ({
    APP_CLIENT_ID: "client-exemple",
    INSTALLATION_ID: "42",
    CLE_APPLICATION: cle,
    ALERTE_DESTINATION: ["proprietaire", "example.com"].join("@"),
    ALERTE: { send },
  });
  const gh = (id: number, event: string, created: string, extra: Record<string, unknown> = {}) => ({
    id,
    event,
    status: "completed",
    conclusion: "success",
    created_at: created,
    actor: { login: "sovermap[bot]" },
    triggering_actor: { login: "sovermap[bot]" },
    ...extra,
  });

  it("signs its token, starts the skipped collection from « main », and writes nothing while the data are fresh", async () => {
    const appels = github(
      {
        "collecte.yml": [gh(1, "schedule", "2026-12-01T05:46:00Z")],
        "fraicheur.yml": [gh(2, "schedule", "2026-12-02T00:45:00Z")],
        "indexnow.yml": [gh(3, "schedule", "2026-12-01T23:50:00Z")],
      },
      "2026-12-01T10:01:57Z",
    );
    const send = vi.fn<Envoi>(async () => ({ messageId: "m" }));
    await tour(jour(2, 4, 5), env(send));
    const relances = appels.filter((a) => a.adresse.endsWith("/dispatches"));
    expect(relances).toHaveLength(1);
    expect(relances[0]?.adresse).toContain("/actions/workflows/collecte.yml/dispatches");
    expect(relances[0]?.corps).toEqual({ ref: "main", inputs: {} });
    // Its token: this repository alone, the Actions permission alone.
    expect(appels[0]?.corps).toEqual({ repositories: ["sovermap"], permissions: { actions: "write" } });
    expect(appels.length).toBeLessThanOrEqual(50);
    expect(send).not.toHaveBeenCalled();
  });

  it("cancels GitHub's late run that it already replaced", async () => {
    const appels = github(
      {
        "collecte.yml": [
          gh(10, "schedule", "2026-12-02T05:46:00Z", { status: "queued", conclusion: null }),
          gh(9, "workflow_dispatch", "2026-12-02T04:02:00Z", {
            status: "in_progress",
            conclusion: null,
            actor: { login: "sovermap-horloge[bot]" },
            triggering_actor: { login: "sovermap-horloge[bot]" },
          }),
        ],
      },
      "2026-12-01T10:01:57Z",
    );
    await tour(jour(2, 6, 0), env());
    expect(appels.filter((a) => a.adresse.endsWith("/cancel")).map((a) => a.adresse)).toEqual([
      "https://api.github.com/repos/sovermap/sovermap/actions/runs/10/cancel",
    ]);
  });

  it("writes once, at the right turn, when the data are older than 36 hours, even without its key", async () => {
    const appels = github({}, "2026-12-01T10:00:00Z");
    const send = vi.fn<Envoi>(async () => ({ messageId: "m" }));
    await tour(jour(2, 22, 0), { ALERTE_DESTINATION: ["proprietaire", "example.com"].join("@"), ALERTE: { send } });
    expect(appels.every((a) => a.adresse.startsWith("https://raw.githubusercontent.com/"))).toBe(true);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0]).toMatchObject({
      to: ["proprietaire", "example.com"].join("@"),
      from: { email: "alertes@sovermap.com", name: "Sovermap" },
      subject: "Sovermap : les données ont plus de 36 heures",
    });
    await tour(jour(2, 22, 15), { ALERTE_DESTINATION: "x", ALERTE: { send } });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("is deployed by tools that touch its own Worker only, never the list of the account's Workers", () => {
    for (const f of readdirSync("scripts/horloge").filter((x) => x.endsWith(".mjs"))) {
      const code = readFileSync(`scripts/horloge/${f}`, "utf8");
      const appels = code.match(/workers\/[a-z]+[^`"'\s]*/g) ?? [];
      expect(appels.length, f).toBeGreaterThan(0);
      for (const a of appels) expect(a, f).toMatch(/^workers\/scripts\/\$\{NOM\}/);
      expect(code, f).toContain('const NOM = "sovermap-horloge";');
      const instructions = code
        .split("\n")
        .filter((l) => !l.trim().startsWith("//"))
        .join("\n");
      expect(instructions, f).not.toMatch(/wrangler/i);
    }
  });

  it("holds no address, no account identifier and no secret in its code", () => {
    for (const f of ["horloge/worker.mjs", "horloge/horaires.mjs"]) {
      const code = readFileSync(f, "utf8");
      expect(code.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? [], f).toEqual(
        f === "horloge/worker.mjs" ? ["alertes@sovermap.com"] : [],
      );
      expect(code, f).not.toMatch(/\b[0-9a-f]{32}\b/);
      expect(code, f).not.toMatch(/BEGIN [A-Z ]*PRIVATE KEY/);
    }
  });
});
