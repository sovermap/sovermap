// Tests of the polite downloader: robots.txt read first and obeyed (RFC 9309), one second between two requests to a
// host, five redirects at most, https only. A fake fetch and a fake clock: no network. Hosts under `.example`.
import { describe, expect, it, vi } from "vitest";
import { agentUtilisateur, autorise, correspond, lireRobots, RefusRobots, Telechargeur } from "./sources";

describe("robots.txt (RFC 9309)", () => {
  it("matches prefixes, wildcards and the end anchor", () => {
    expect(correspond("/fish", "/fish.html")).toBe(true);
    expect(correspond("/fish", "/Fish.asp")).toBe(false);
    expect(correspond("/*.php", "/folder/filename.php?parameters")).toBe(true);
    expect(correspond("/*.php$", "/filename.php")).toBe(true);
    expect(correspond("/*.php$", "/filename.php?parameters")).toBe(false);
    expect(correspond("/fish*.php", "/fishheads/catfish.php?parameters")).toBe(true);
    expect(correspond("/*/raw", "/groupe/projet/raw")).toBe(true);
  });

  it("never takes long on a crafted rule", () => {
    const regle = `/${"a*".repeat(200)}b`;
    const chemin = `/${"a".repeat(5_000)}`;
    const debut = performance.now();
    expect(correspond(regle, chemin)).toBe(false);
    expect(performance.now() - debut).toBeLessThan(1_000);
  });

  it("applies the group of our agent, else « * », the longest rule winning and « allow » on a tie", () => {
    const robots = lireRobots(
      ["User-agent: *", "Disallow: /api/", "Allow: /api/public", "", "User-agent: autre-robot", "Disallow: /"].join(
        "\n",
      ),
    );
    expect(autorise(robots, "/api/prive")).toBe(false);
    expect(autorise(robots, "/api/public/liste")).toBe(true);
    expect(autorise(robots, "/donnees.zip")).toBe(true);
    const pourNous = lireRobots("User-agent: Sovermap-bot\nDisallow: /\n\nUser-agent: *\nAllow: /\n");
    expect(autorise(pourNous, "/x")).toBe(false);
  });
});

type Appel = { url: string; agent: string | null; quand: number };

function faux(reponses: Record<string, { status: number; corps?: string; location?: string }>) {
  const appels: Appel[] = [];
  let horloge = 0;
  const fetchFaux = (async (entree: string | URL | Request, init?: RequestInit) => {
    const url = entree.toString();
    const entetes = new Headers(init?.headers);
    appels.push({ url, agent: entetes.get("user-agent"), quand: horloge });
    const r = reponses[url] ?? { status: 404 };
    const headers = new Headers(r.location ? { location: r.location } : {});
    return new Response(r.status >= 300 && r.status < 400 ? null : (r.corps ?? ""), { status: r.status, headers });
  }) as typeof fetch;
  const dormir = async (ms: number) => {
    horloge += ms;
  };
  const vraieDate = Date.now;
  return {
    appels,
    telechargeur: () => {
      Date.now = () => horloge;
      return new Telechargeur({
        agent: agentUtilisateur("1"),
        fetch: fetchFaux,
        dormir,
      });
    },
    retablir: () => {
      Date.now = vraieDate;
    },
  };
}

describe("the polite downloader", () => {
  it("reads robots.txt first, then waits one second before the file, with its user agent", async () => {
    const f = faux({
      "https://donnees.example/robots.txt": { status: 200, corps: "User-agent: *\nDisallow: /prive/\n" },
      "https://donnees.example/fichier.csv": { status: 200, corps: "a,b\n" },
    });
    try {
      const t = f.telechargeur();
      const r = await t.obtenir("https://donnees.example/fichier.csv");
      expect(r.corps.toString()).toBe("a,b\n");
      expect(f.appels.map((a) => a.url)).toEqual([
        "https://donnees.example/robots.txt",
        "https://donnees.example/fichier.csv",
      ]);
      expect((f.appels[1]?.quand ?? 0) - (f.appels[0]?.quand ?? 0)).toBeGreaterThanOrEqual(1000);
      expect(f.appels.every((a) => a.agent?.startsWith("Sovermap-bot/") === true)).toBe(true);
      await expect(t.obtenir("https://donnees.example/prive/x")).rejects.toBeInstanceOf(RefusRobots);
    } finally {
      f.retablir();
    }
  });

  it("checks the robots.txt of every host a redirect leads to, and refuses plain http", async () => {
    const f = faux({
      "https://a.example/robots.txt": { status: 404 },
      "https://a.example/f": { status: 302, location: "https://b.example/f" },
      "https://b.example/robots.txt": { status: 200, corps: "User-agent: *\nDisallow: /\n" },
      "https://c.example/robots.txt": { status: 404 },
      "https://c.example/f": { status: 302, location: "http://c.example/f" },
    });
    try {
      const t = f.telechargeur();
      await expect(t.obtenir("https://a.example/f")).rejects.toBeInstanceOf(RefusRobots);
      await expect(t.obtenir("https://c.example/f")).rejects.toThrow(/non https/);
    } finally {
      f.retablir();
    }
  });

  describe("the bounds of a download", () => {
    // A downloader on a fake clock, whose fake fetch is given the requests it receives.
    const avec = (reponse: (url: string, init: RequestInit | undefined) => Response) => {
      let horloge = 0;
      const vraieDate = Date.now;
      Date.now = () => horloge;
      const appels: { url: string; entetes: Headers; signal: AbortSignal | null | undefined }[] = [];
      const fetchFaux = (async (entree: string | URL | Request, init?: RequestInit) => {
        const url = entree.toString();
        appels.push({ url, entetes: new Headers(init?.headers), signal: init?.signal });
        return reponse(url, init);
      }) as typeof fetch;
      const t = new Telechargeur({
        agent: "Sovermap-bot/1",
        fetch: fetchFaux,
        dormir: async (ms) => void (horloge += ms),
      });
      return { t, appels, retablir: () => void (Date.now = vraieDate) };
    };

    it("keeps the caller's headers for the host it asked for, never sends them to the host of a redirect", async () => {
      const f = avec((url) =>
        url === "https://a.example/f"
          ? new Response(null, { status: 302, headers: { location: "https://b.example/f" } })
          : new Response(url.endsWith("/robots.txt") ? "" : "ok", { status: url.endsWith("/robots.txt") ? 404 : 200 }),
      );
      try {
        await f.t.obtenir("https://a.example/f", { authorization: "jeton-d-essai", range: "bytes=0-9" });
        const vers = (url: string) => f.appels.find((a) => a.url === url);
        expect(vers("https://a.example/f")?.entetes.get("authorization")).toBe("jeton-d-essai");
        expect(vers("https://b.example/f")?.entetes.get("authorization")).toBeNull();
        // A range (the files of the directory are asked by ranges, on the CDN a redirect leads to) goes on to the new host.
        expect(vers("https://a.example/f")?.entetes.get("range")).toBe("bytes=0-9");
        expect(vers("https://b.example/f")?.entetes.get("range")).toBe("bytes=0-9");
        expect(vers("https://b.example/f")?.entetes.get("user-agent")).toBe("Sovermap-bot/1");
      } finally {
        f.retablir();
      }
    });

    it("reads a robots.txt within a time limit, refuses one that is too large or that came by plain http", async () => {
      const f = avec((url) => {
        if (url === "https://grand.example/robots.txt") return new Response("#".repeat(600 * 1024), { status: 200 });
        if (url === "https://annonce.example/robots.txt")
          return new Response("#", { status: 200, headers: { "content-length": String(600 * 1024) } });
        if (url === "https://http.example/robots.txt") {
          const r = new Response("User-agent: *\nDisallow:\n", { status: 200 });
          Object.defineProperty(r, "url", { value: "http://http.example/robots.txt" });
          return r;
        }
        return new Response(url.endsWith("/robots.txt") ? "" : "ok", {
          status: url.endsWith("/robots.txt") ? 404 : 200,
        });
      });
      try {
        await expect(f.t.obtenir("https://grand.example/f")).rejects.toThrow(
          /robots\.txt de grand\.example : fichier trop grand/,
        );
        await expect(f.t.obtenir("https://annonce.example/f")).rejects.toThrow(/octets annoncés/);
        await expect(f.t.obtenir("https://http.example/f")).rejects.toThrow(/hors https/);
        await f.t.obtenir("https://normal.example/f");
        for (const a of f.appels.filter((x) => x.url.endsWith("/robots.txt"))) expect(a.signal, a.url).toBeDefined();
      } finally {
        f.retablir();
      }
    });
  });

  it("refuses a body larger than its limit, announced or not", async () => {
    let horloge = 0;
    const vraieDate = Date.now;
    Date.now = () => horloge;
    try {
      const fetchFaux = (async (entree: string | URL | Request) => {
        const url = entree.toString();
        if (url.endsWith("/robots.txt")) return new Response("", { status: 404 });
        if (url.endsWith("/annonce"))
          return new Response("x".repeat(10), { status: 200, headers: { "content-length": "999999" } });
        return new Response("x".repeat(2_000), { status: 200 });
      }) as typeof fetch;
      const t = new Telechargeur({
        agent: "Sovermap-bot/1",
        fetch: fetchFaux,
        dormir: async (ms) => void (horloge += ms),
        tailleMax: 1_000,
      });
      await expect(t.obtenir("https://e.example/annonce")).rejects.toThrow(/trop grand/);
      await expect(t.obtenir("https://e.example/flux")).rejects.toThrow(/trop grand/);
    } finally {
      Date.now = vraieDate;
    }
  });

  it("forbids everything when robots.txt answers a server error", async () => {
    const f = faux({ "https://d.example/robots.txt": { status: 503 } });
    try {
      await expect(f.telechargeur().obtenir("https://d.example/f")).rejects.toBeInstanceOf(RefusRobots);
    } finally {
      f.retablir();
    }
  });

  it("reads robots.txt once and gives requests asked at once one slot each, a second apart", async () => {
    const appels: string[] = [];
    const attentes: number[] = [];
    const vraieDate = Date.now;
    Date.now = () => 1_000_000;
    try {
      const t = new Telechargeur({
        agent: agentUtilisateur("1"),
        fetch: (async (url: string | URL | Request) => {
          appels.push(String(url));
          return new Response(String(url).endsWith("/robots.txt") ? "" : "x", { status: 200 });
        }) as typeof fetch,
        // A clock that stands still: each request's wait is its slot's distance from now.
        dormir: async (ms) => void attentes.push(ms),
      });
      // Three ranges a reader asks together, as hyparquet does for a file of several row groups.
      await Promise.all(["a", "b", "c"].map((x) => t.obtenir(`https://d.example/${x}`)));
      expect(appels.filter((u) => u.endsWith("/robots.txt"))).toHaveLength(1);
      expect(attentes.sort((x, y) => x - y)).toEqual([1000, 2000, 3000]);
    } finally {
      Date.now = vraieDate;
    }
  });
});

describe("the agent string", () => {
  it("names the project and its repository, then its method page once the door is open, never a person's account nor an e-mail", () => {
    expect(agentUtilisateur("0.2.0", {})).toBe("Sovermap-bot/0.2.0 (+https://github.com/sovermap/sovermap)");
    expect(agentUtilisateur("0.2.0", { PORTE: "fermee" })).toBe(
      "Sovermap-bot/0.2.0 (+https://github.com/sovermap/sovermap)",
    );
    expect(agentUtilisateur("0.2.0", { PORTE: "ouverte-indexee" })).toBe(
      "Sovermap-bot/0.2.0 (+https://sovermap.com/methode)",
    );
    for (const porte of ["", "fermee", "ouverte"]) expect(agentUtilisateur("0.2.0", { PORTE: porte })).not.toMatch(/@/);
  });
});

describe("the pace that a caller asks", () => {
  it("is never under a second, and is longer when the caller or the host wants it", async () => {
    const attentes = async (espacementMs: number | undefined, robots: string) => {
      const pauses: number[] = [];
      let maintenant = 1_000_000;
      vi.spyOn(Date, "now").mockImplementation(() => maintenant);
      const t = new Telechargeur({
        agent: "Sovermap-bot/essai (+https://exemple.example)",
        ...(espacementMs === undefined ? {} : { espacementMs }),
        fetch: async (entree) => new Response(String(entree).endsWith("/robots.txt") ? robots : "ok", { status: 200 }),
        dormir: async (ms) => {
          pauses.push(ms);
          maintenant += ms;
        },
      });
      try {
        await t.obtenir("https://registre.example/fiche/1");
        await t.obtenir("https://registre.example/fiche/2");
      } finally {
        vi.restoreAllMocks();
      }
      return pauses;
    };
    expect(await attentes(undefined, "")).toEqual([1000, 1000]);
    expect(await attentes(200, "")).toEqual([1000, 1000]);
    expect(await attentes(1600, "")).toEqual([1600, 1600]);
    expect((await attentes(1600, "User-agent: *\nCrawl-delay: 5\n")).at(-1)).toBe(5000);
  });
});
