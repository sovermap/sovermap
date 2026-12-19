// The tool that puts a secret into the repository's settings by a pipe (scripts/entretien/poser-secret.mjs). No network, no
// real key, no real token: a fake « envoyer », a fake variable setter and a fake clipboard that keep what they were given
// and in which order.
import { generateKeyPairSync } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEPOT,
  envoyer,
  finDuJeton,
  formeDeLaCle,
  jetonDuPressePapiers,
  poserVariable,
  principal,
  ressembleAUnAutreService,
  VARIABLE_FIN,
  type Cible,
} from "../scripts/entretien/poser-secret.mjs";

const { privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});
// Assembled at run time: no string of the shape of a real token appears in the file.
const JETON = ["vcp", "essai", "jeton", "pour", "les", "tests", "0123456789"].join("_");
const AUJOURDHUI = new Date("2026-12-19T12:00:00Z");
const FIN_FUTURE = "2027-11-27";

type Evenement = "secret" | "variable" | "presse-papiers-lu" | "presse-papiers-vide";

function dispositif(surcharge: Parameters<typeof principal>[1] = {}) {
  const lignes: string[] = [];
  const envois: { cible: Cible; valeur: string }[] = [];
  const variables: { nom: string; valeur: string }[] = [];
  const evenements: Evenement[] = [];
  return {
    lignes,
    envois,
    variables,
    evenements,
    vides: () => evenements.filter((e) => e === "presse-papiers-vide").length,
    deps: {
      journal: (l: string) => lignes.push(l),
      maintenant: () => AUJOURDHUI,
      lirePressePapiers: () => {
        evenements.push("presse-papiers-lu");
        return `${JETON}\r\n`;
      },
      envoyer: (cible: Cible, valeur: string) => {
        envois.push({ cible, valeur });
        evenements.push("secret");
        return null;
      },
      poserVariable: (nom: string, valeur: string) => {
        variables.push({ nom, valeur });
        evenements.push("variable");
        return null;
      },
      viderPressePapiers: () => {
        evenements.push("presse-papiers-vide");
      },
      ...surcharge,
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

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

  it("the end of the token is « aucune » or a real day after today, nothing else", () => {
    expect(finDuJeton("aucune", AUJOURDHUI)).toBe("aucune");
    expect(finDuJeton(FIN_FUTURE, AUJOURDHUI)).toBe(FIN_FUTURE);
    expect(finDuJeton("2026-12-20", AUJOURDHUI)).toBe("2026-12-20");
    // Today, the past, a day that does not exist, a wrong form, another word, nothing.
    for (const mauvais of ["2026-12-19", "2026-12-18", "2025-01-01", "2027-02-30", "2027-13-01", "2027-1-1"]) {
      expect(finDuJeton(mauvais, AUJOURDHUI), mauvais).toBeNull();
    }
    for (const mauvais of ["Aucune", "jamais", "none", "", undefined, "2027-11-27T00:00:00Z", "27/11/2027"]) {
      expect(finDuJeton(mauvais, AUJOURDHUI), String(mauvais)).toBeNull();
    }
  });
});

describe("the tokens of other services", () => {
  // Assembled at run time: no string of the shape of a real token appears in the file.
  const AUTRES = [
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
  ].map((debut) => `${debut}${"x1".repeat(12)}`);

  it("knows how the tokens of other well-known services begin, and not how Vercel's do", () => {
    for (const autre of AUTRES) expect(ressembleAUnAutreService(autre), autre.slice(0, 6)).toBe(true);
    expect(ressembleAUnAutreService(JETON)).toBe(false);
    expect(ressembleAUnAutreService("a".repeat(24))).toBe(false);
  });

  it("vercel: a clipboard that holds such a token is refused with a clear message, before anything is sent", async () => {
    for (const autre of AUTRES) {
      const d = dispositif({
        lirePressePapiers: () => `${autre}\r\n`,
      });
      expect(await principal(["vercel", "--fin", "aucune"], d.deps)).toBe(1);
      expect(d.envois).toHaveLength(0);
      expect(d.variables).toHaveLength(0);
      expect(d.vides()).toBe(0);
      expect(d.lignes.join("\n")).toMatch(/commence comme celui d'un autre service que Vercel/);
      expect(d.lignes.join("\n")).not.toContain(autre);
    }
  });
});

describe("what goes to the robot's tool", () => {
  const valeur = ["valeur", "secrete", "de", "l", "essai"].join("-");
  const lanceur = () => {
    const vus: { commande: string; arguments_: string[]; options: Record<string, unknown> }[] = [];
    const lancer = (commande: string, arguments_: string[], options: Record<string, unknown>) => {
      vus.push({ commande, arguments_, options });
      return { status: 0, error: undefined };
    };
    return { vus, lancer };
  };

  it("a secret goes in its standard input and nowhere in its arguments; the arguments are constants", () => {
    const { vus, lancer } = lanceur();
    expect(envoyer({ nom: "CLE_ROBOT", environnement: "rotation" }, valeur, lancer)).toBeNull();
    expect(vus).toHaveLength(1);
    const { commande, arguments_, options } = vus[0]!;
    expect(commande).toBe("bash");
    // The script, then the constants of the command; no element holds the value, nor any part of it.
    expect(arguments_.slice(1)).toEqual(["secret", "set", "CLE_ROBOT", "--env", "rotation", "-R", DEPOT]);
    expect(arguments_[0]).toMatch(/ghs\.sh$/);
    for (const a of arguments_) expect(a).not.toContain(valeur.slice(0, 8));
    expect(options["input"]).toBe(valeur);
    // The tool's output stays in the pipes this process reads and drops: nothing is inherited, so nothing is shown.
    expect(options["stdio"]).toBeUndefined();
  });

  it("the variable of the token's end is set by the same tool, repository-wide, with its value on the arguments", () => {
    for (const fin of ["aucune", FIN_FUTURE]) {
      const { vus, lancer } = lanceur();
      expect(poserVariable(VARIABLE_FIN, fin, lancer)).toBeNull();
      expect(vus).toHaveLength(1);
      const { commande, arguments_, options } = vus[0]!;
      expect(commande).toBe("bash");
      expect(arguments_[0]).toMatch(/ghs\.sh$/);
      expect(arguments_.slice(1)).toEqual(["variable", "set", "VERCEL_JETON_FIN", "-b", fin, "-R", DEPOT]);
      expect(options["input"]).toBeUndefined();
      expect(options["stdio"]).toBeUndefined();
    }
  });

  it("says why it failed and never what the tool answered, nor the value", () => {
    const rate = () => ({ status: 1, error: undefined, stdout: valeur, stderr: valeur });
    const message = envoyer({ nom: "VERCEL_TOKEN", environnement: "production" }, valeur, rate as never);
    expect(message).toMatch(/code 1/);
    expect(message).not.toContain(valeur);
    const nonLance = () => ({ status: null, error: Object.assign(new Error(valeur), { code: "ENOENT" }) });
    const autre = envoyer({ nom: "VERCEL_TOKEN", environnement: "production" }, valeur, nonLance as never);
    expect(autre).toMatch(/ENOENT/);
    expect(autre).not.toContain(valeur);
    const variable = poserVariable(VARIABLE_FIN, "aucune", rate as never);
    expect(variable).toMatch(/code 1/);
    expect(variable).not.toContain(valeur);
  });
});

describe("the command", () => {
  it("rotation: sends the key to the secret of the environment « rotation », and prints no value", async () => {
    const d = dispositif({ lireCle: () => privateKey });
    expect(await principal(["rotation"], d.deps)).toBe(0);
    expect(d.envois).toEqual([{ cible: { nom: "CLE_ROBOT", environnement: "rotation" }, valeur: privateKey }]);
    expect(d.variables).toHaveLength(0);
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

  it("vercel: the secret first, then the variable of the end, then the clipboard is emptied; no value is printed", async () => {
    for (const fin of ["aucune", FIN_FUTURE]) {
      const d = dispositif();
      expect(await principal(["vercel", "--fin", fin], d.deps)).toBe(0);
      expect(d.envois).toEqual([{ cible: { nom: "VERCEL_TOKEN", environnement: "production" }, valeur: JETON }]);
      expect(d.variables).toEqual([{ nom: "VERCEL_JETON_FIN", valeur: fin }]);
      expect(d.evenements).toEqual(["presse-papiers-lu", "secret", "variable", "presse-papiers-vide"]);
      expect(d.lignes.join("\n")).toMatch(new RegExp(`VERCEL_JETON_FIN \\(${fin}\\)`));
      expect(d.lignes.join("\n")).not.toContain(JETON);
    }
  });

  it("vercel: asks nothing of Vercel, whatever the token", async () => {
    const reseau = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("aucun appel attendu"));
    const d = dispositif();
    expect(await principal(["vercel", "--fin", "aucune"], d.deps)).toBe(0);
    expect(reseau).not.toHaveBeenCalled();
  });

  it("vercel: no flag, another flag, a missing or an extra value is refused with the usage; nothing is read or written", async () => {
    for (const argv of [
      ["vercel"],
      ["vercel", "--fin"],
      ["vercel", "aucune"],
      ["vercel", "--autre", "aucune"],
      ["vercel", "--fin=aucune"],
      ["vercel", "--fin", "aucune", "--en-plus"],
      ["vercel", "--fin", "aucune", FIN_FUTURE],
    ]) {
      const d = dispositif();
      expect(await principal(argv, d.deps), argv.join(" ")).toBe(1);
      expect(d.lignes.join("\n")).toMatch(/usage.*--fin aucune\|AAAA-MM-JJ/);
      expect(d.evenements, argv.join(" ")).toEqual([]);
      expect(d.envois).toHaveLength(0);
      expect(d.variables).toHaveLength(0);
    }
  });

  it("vercel: an end that is no day, a day that has passed, or today, is refused before the clipboard is even read", async () => {
    for (const fin of ["jamais", "2027-02-30", "2026-12-19", "2026-01-01", "Aucune", ""]) {
      const d = dispositif();
      expect(await principal(["vercel", "--fin", fin], d.deps), fin).toBe(1);
      expect(d.lignes.join("\n")).toMatch(/ÉCHEC, la fin du jeton doit être « aucune » ou une date à venir/);
      expect(d.evenements, fin).toEqual([]);
      expect(d.envois).toHaveLength(0);
      expect(d.variables).toHaveLength(0);
      // The refused value is not repeated.
      if (fin !== "") expect(d.lignes.join("\n")).not.toContain(fin);
    }
  });

  it("vercel: a clipboard that holds no token sends nothing and is left as it is", async () => {
    for (const lue of ["", "deux mots", `${JETON}\nautre ligne`]) {
      const d = dispositif({ lirePressePapiers: () => lue });
      expect(await principal(["vercel", "--fin", "aucune"], d.deps)).toBe(1);
      expect(d.envois).toHaveLength(0);
      expect(d.variables).toHaveLength(0);
      expect(d.vides()).toBe(0);
      expect(d.lignes.join("\n")).not.toContain(JETON);
    }
  });

  it("vercel: a failure of the secret is told by its reason, and neither the variable nor the clipboard is touched", async () => {
    const d = dispositif({ envoyer: () => "l'envoi a rendu le code 1 (rien de la sortie n'est montré)" });
    expect(await principal(["vercel", "--fin", FIN_FUTURE], d.deps)).toBe(1);
    expect(d.variables).toHaveLength(0);
    expect(d.vides()).toBe(0);
    expect(d.lignes.join("\n")).toMatch(/code 1/);
    expect(d.lignes.join("\n")).not.toContain(JETON);
  });

  it("vercel: a failure of the variable after the secret is said plainly, exits 1, and keeps the clipboard for the second try", async () => {
    const d = dispositif({ poserVariable: () => "l'envoi a rendu le code 1 (rien de la sortie n'est montré)" });
    expect(await principal(["vercel", "--fin", "aucune"], d.deps)).toBe(1);
    expect(d.envois).toHaveLength(1);
    expect(d.vides()).toBe(0);
    const dit = d.lignes.join("\n");
    expect(dit).toMatch(/le secret VERCEL_TOKEN est posé, mais la variable VERCEL_JETON_FIN ne l'est pas/);
    expect(dit).toMatch(/relance la même commande/);
    expect(dit).not.toContain(JETON);
    expect(d.evenements).toEqual(["presse-papiers-lu", "secret"]);
  });

  it("an unknown name, or none, or two, is refused with the usage", async () => {
    for (const argv of [[], ["autre"], ["rotation", "vercel"], ["rotation", "--fin", "aucune"]]) {
      const d = dispositif();
      expect(await principal(argv, d.deps)).toBe(1);
      expect(d.lignes.join("\n")).toMatch(/usage/);
      expect(d.envois).toHaveLength(0);
      expect(d.variables).toHaveLength(0);
    }
  });
});
