// The tool that puts a secret into the repository's settings by a pipe (scripts/entretien/poser-secret.mjs). No network, no
// real key, no real token: a fake Vercel and a fake « envoyer » that keeps what it was given.
import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  formeDeLaCle,
  jetonDuPressePapiers,
  principal,
  questionnerVercel,
  type Cible,
} from "../scripts/entretien/poser-secret.mjs";

const { privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});
// Assembled at run time: no string of the shape of a real token appears in the file.
const JETON = ["vcp", "essai", "jeton", "pour", "les", "tests", "0123456789"].join("_");

const reponseVercel = (statut: number, corps: unknown) =>
  (async () => new Response(JSON.stringify(corps), { status: statut })) as typeof fetch;

function dispositif(surcharge: Parameters<typeof principal>[1] = {}) {
  const lignes: string[] = [];
  const envois: { cible: Cible; valeur: string }[] = [];
  let vide = 0;
  return {
    lignes,
    envois,
    vides: () => vide,
    deps: {
      journal: (l: string) => lignes.push(l),
      envoyer: (cible: Cible, valeur: string) => {
        envois.push({ cible, valeur });
        return null;
      },
      viderPressePapiers: () => {
        vide += 1;
      },
      ...surcharge,
    },
  };
}

describe("the shapes", () => {
  it("knows a private key in PEM form and nothing else", () => {
    expect(formeDeLaCle(privateKey)).toBe(true);
    expect(formeDeLaCle("")).toBe(false);
    // An empty body between the two lines: assembled at run time, so that the file holds no key header.
    const entete = ["-----BEGIN", "PRIVATE", "KEY-----"].join(" ");
    const pied = ["-----END", "PRIVATE", "KEY-----"].join(" ");
    expect(formeDeLaCle(`${entete}\n${pied}`)).toBe(false);
    expect(formeDeLaCle(`${privateKey}\nautre chose`)).toBe(false);
    expect(formeDeLaCle("un mot de passe")).toBe(false);
  });

  it("takes one line of token characters from the clipboard, nothing else", () => {
    expect(jetonDuPressePapiers(`  ${JETON}\r\n`)).toBe(JETON);
    expect(jetonDuPressePapiers("")).toBeNull();
    expect(jetonDuPressePapiers("deux mots collés ensemble")).toBeNull();
    expect(jetonDuPressePapiers(`${JETON}\nautre ligne`)).toBeNull();
    expect(jetonDuPressePapiers("court")).toBeNull();
  });
});

describe("what Vercel says of the token", () => {
  it("a token without an end date has none; one with an end date says it; a refusal says its status", async () => {
    expect(await questionnerVercel(reponseVercel(200, { token: { id: "x", name: "n" } }), JETON)).toEqual({
      fin: null,
    });
    expect(
      await questionnerVercel(reponseVercel(200, { token: { id: "x", expiresAt: Date.UTC(2027, 10, 27) } }), JETON),
    ).toEqual({ fin: "2027-11-27" });
    expect(await questionnerVercel(reponseVercel(403, {}), JETON)).toEqual({ refus: 403 });
    expect(await questionnerVercel(reponseVercel(200, {}), JETON)).toEqual({ refus: 0 });
  });

  it("sends the token as a bearer header to the token's own address, and nowhere else", async () => {
    const vus: { url: string; autorisation: string | null }[] = [];
    const fetchFn = (async (url: string, init: RequestInit) => {
      vus.push({ url: String(url), autorisation: new Headers(init.headers).get("authorization") });
      return new Response(JSON.stringify({ token: {} }), { status: 200 });
    }) as unknown as typeof fetch;
    await questionnerVercel(fetchFn, JETON);
    expect(vus).toEqual([{ url: "https://api.vercel.com/v5/user/tokens/current", autorisation: `Bearer ${JETON}` }]);
  });
});

describe("the command", () => {
  it("rotation: sends the key to the secret of the environment « rotation », and prints no value", async () => {
    const d = dispositif({ lireCle: () => privateKey });
    expect(await principal(["rotation"], d.deps)).toBe(0);
    expect(d.envois).toEqual([{ cible: { nom: "CLE_ROBOT", environnement: "rotation" }, valeur: privateKey }]);
    expect(d.lignes.join("\n")).toMatch(/écrit \(CLE_ROBOT, environnement rotation\)/);
    expect(d.lignes.join("\n")).not.toContain(privateKey.slice(40, 80));
  });

  it("rotation: sends nothing when the key is absent or is not a key", async () => {
    for (const lue of ["", "pas une clé"]) {
      const d = dispositif({ lireCle: () => lue });
      expect(await principal(["rotation"], d.deps)).toBe(1);
      expect(d.envois).toHaveLength(0);
      expect(d.lignes.join("\n")).toMatch(/ÉCHEC/);
    }
  });

  it("vercel: a token that never ends goes to the secret of the environment « production », and the clipboard is emptied", async () => {
    const d = dispositif({
      lirePressePapiers: () => `${JETON}\r\n`,
      fetchFn: reponseVercel(200, { token: { id: "x" } }),
    });
    expect(await principal(["vercel"], d.deps)).toBe(0);
    expect(d.envois).toEqual([{ cible: { nom: "VERCEL_TOKEN", environnement: "production" }, valeur: JETON }]);
    expect(d.vides()).toBe(1);
    expect(d.lignes.join("\n")).not.toContain(JETON);
  });

  it("vercel: a token with an end date, one Vercel refuses, or no token at all sends nothing and keeps the clipboard", async () => {
    const avecFin = dispositif({
      lirePressePapiers: () => JETON,
      fetchFn: reponseVercel(200, { token: { expiresAt: Date.UTC(2027, 10, 27) } }),
    });
    expect(await principal(["vercel"], avecFin.deps)).toBe(1);
    expect(avecFin.lignes.join("\n")).toMatch(/finit le 2027-11-27/);
    const refuse = dispositif({ lirePressePapiers: () => JETON, fetchFn: reponseVercel(401, {}) });
    expect(await principal(["vercel"], refuse.deps)).toBe(1);
    const vide = dispositif({ lirePressePapiers: () => "", fetchFn: reponseVercel(200, { token: {} }) });
    expect(await principal(["vercel"], vide.deps)).toBe(1);
    for (const d of [avecFin, refuse, vide]) {
      expect(d.envois).toHaveLength(0);
      expect(d.vides()).toBe(0);
      expect(d.lignes.join("\n")).not.toContain(JETON);
    }
  });

  it("an unknown name, or none, or two, is refused with the usage", async () => {
    for (const argv of [[], ["autre"], ["rotation", "vercel"]]) {
      const d = dispositif();
      expect(await principal(argv, d.deps)).toBe(1);
      expect(d.lignes.join("\n")).toMatch(/usage/);
      expect(d.envois).toHaveLength(0);
    }
  });

  it("a failure of the robot's tool is told by its reason, not by what it said, and the clipboard stays", async () => {
    const d = dispositif({
      lirePressePapiers: () => JETON,
      fetchFn: reponseVercel(200, { token: {} }),
      envoyer: () => "l'envoi a rendu le code 1 (rien de la sortie n'est montré)",
    });
    expect(await principal(["vercel"], d.deps)).toBe(1);
    expect(d.vides()).toBe(0);
    expect(d.lignes.join("\n")).toMatch(/code 1/);
  });
});
