import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "../app/robots";
import { securityHeaders } from "../lib/security/headers";
import { indexingOpen, servedVersion } from "../lib/site";
import { findDesignViolations } from "../scripts/lib/design-rules";
import { decide } from "../scripts/vercel-ignore";

describe("security headers", () => {
  const headers = (indexing: boolean, open = false) =>
    Object.fromEntries(securityHeaders({ development: false, indexing, open }).map((h) => [h.key, h.value]));

  it("allow no third party and close every browser feature", () => {
    const h = headers(false);
    const csp = h["Content-Security-Policy"] ?? "";
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("connect-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toMatch(/https?:\/\//);
    expect(csp).not.toContain("unsafe-eval");
    expect(h["X-Content-Type-Options"]).toBe("nosniff");
    expect(h["Strict-Transport-Security"]).toContain("max-age=");
    expect(h["Cross-Origin-Opener-Policy"]).toBe("same-origin");
    expect(h["Cross-Origin-Resource-Policy"]).toBe("same-origin");
    // Nothing goes to the sites the pages cite (G.1, internet.nl).
    expect(h["Referrer-Policy"]).toBe("same-origin");
    expect(h["Permissions-Policy"]).toContain("camera=()");
  });

  it("keep the site out of search engines until the launch", () => {
    expect(headers(false)["X-Robots-Tag"]).toBe("noindex, nofollow");
    expect(headers(true)["X-Robots-Tag"]).toBeUndefined();
  });

  it("ask for HTTPS for two years, the subdomains too from the launch only, never preloaded (MEGA C3, C.5)", () => {
    expect(headers(false)["Strict-Transport-Security"]).toBe("max-age=63072000");
    expect(headers(false, true)["Strict-Transport-Security"]).toBe("max-age=63072000; includeSubDomains");
    expect(headers(true, true)["Strict-Transport-Security"]).toBe("max-age=63072000; includeSubDomains");
    for (const open of [false, true]) {
      const liste = securityHeaders({ development: false, indexing: open, open });
      const hsts = liste.filter((h) => h.key.toLowerCase() === "strict-transport-security");
      expect(hsts).toHaveLength(1);
      expect(hsts[0]?.value).not.toContain("preload");
    }
  });
});

describe("site", () => {
  it("shows the short commit of the build, or « local »", () => {
    expect(servedVersion({ VERCEL_GIT_COMMIT_SHA: "ABCDEF1234567" })).toBe("abcdef1");
    expect(servedVersion({})).toBe("local");
    expect(servedVersion({ VERCEL_GIT_COMMIT_SHA: "pas-un-sha" })).toBe("local");
  });
  it("falls back on GITHUB_SHA when Vercel's variable is absent or empty (the deployment workflow, MEGA C3, B.5)", () => {
    const sha = "0123456789abcdef0123456789abcdef01234567";
    expect(servedVersion({ GITHUB_SHA: sha })).toBe("0123456");
    expect(servedVersion({ VERCEL_GIT_COMMIT_SHA: "", GITHUB_SHA: sha })).toBe("0123456");
    expect(servedVersion({ VERCEL_GIT_COMMIT_SHA: "ABCDEF1234567", GITHUB_SHA: sha })).toBe("abcdef1");
  });
  it("opens indexing only on SITE_INDEXING=open, through an open door (SITE_PUBLIC=open)", () => {
    expect(indexingOpen({ SITE_PUBLIC: "open", SITE_INDEXING: "open" })).toBe(true);
    expect(indexingOpen({ SITE_INDEXING: "open" })).toBe(false);
    expect(indexingOpen({ SITE_PUBLIC: "open", SITE_INDEXING: "closed" })).toBe(false);
    expect(indexingOpen({})).toBe(false);
  });
});

describe("robots.txt", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("is closed to every robot while the site is not open", () => {
    vi.stubEnv("SITE_INDEXING", "");
    expect(robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
    // Behind a closed door, SITE_INDEXING=open alone changes nothing.
    vi.stubEnv("SITE_PUBLIC", "");
    vi.stubEnv("SITE_INDEXING", "open");
    expect(robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
  });
  it("announces the sitemap by its absolute address once open, and leaves it out without the site's address", () => {
    vi.stubEnv("SITE_PUBLIC", "open");
    vi.stubEnv("SITE_INDEXING", "open");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://site.example/");
    expect(robots().sitemap).toBe("https://site.example/sitemap.xml");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(robots().sitemap).toBeUndefined();
  });
});

describe("design rules", () => {
  it("catch the bans of the cahier (§8.3)", () => {
    const rules = (file: string, source: string) => findDesignViolations(file, source).map((v) => v.rule);
    expect(rules("app/page.tsx", `<div className="rounded-xl shadow-lg bg-white">`)).toEqual([
      "no-default-radius",
      "no-default-shadow",
      "no-clinical-white",
    ]);
    expect(rules("app/page.tsx", `<p className="text-[#ff00aa]">`)).toEqual(["no-raw-color"]);
    expect(rules("app/globals.css", `--color-x: #ff00aa;`)).toEqual([]);
    expect(rules("lib/i18n/fr.ts", `x: "un — deux — trois"`)).toEqual(["no-dash-series"]);
    expect(rules("app/page.tsx", `<p className="backdrop-blur-md bg-clip-text">`)).toEqual(["no-glass", "no-rainbow-text"]);
  });
});

describe("vercel-ignore", () => {
  it("always builds production, and skips a preview that only changed documents or tooling", () => {
    expect(decide({ branch: "main", vercelEnv: "production", changed: ["docs/a.md"] }).build).toBe(true);
    expect(decide({ branch: "feat/x", vercelEnv: "preview", changed: ["docs/a.md", "tests/b.test.ts"] }).build).toBe(false);
    expect(decide({ branch: "feat/x", vercelEnv: "preview", changed: ["docs/a.md", "app/page.tsx"] }).build).toBe(true);
    expect(decide({ branch: "feat/x", vercelEnv: "preview", changed: null }).build).toBe(true);
    expect(decide({ branch: null, vercelEnv: "preview", changed: [] }).build).toBe(true);
  });
});
