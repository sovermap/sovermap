import { defineConfig, devices } from "@playwright/test";
import { DONNEES_ESSAI } from "./e2e-site/donnees";

// The end-to-end tests of the full site (D.8): the door and indexing open (to test the robots rule of each page and the
// sitemaps, D.7), on a small made-up published state (written by scripts/donnees-essai.ts with the collection's own
// publication code) read from a local folder instead of GitHub, with a made-up account name: no network, no real data.
// Port 3101, never 3100 nor 3000; a production build, never deployed. The door-closed tests keep their own configuration
// (playwright.config.ts).
const PORT = 3101;
const channel = process.env["PW_CHANNEL"] ?? "msedge";
// The local browsers too, on demand: PW_NAVIGATEURS="firefox,webkit" adds, for each, a desktop project
// and a phone project (touch). Firefox is the poste's own (`moz-firefox`); WebKit is Playwright's. Never in the CI, which
// runs the browser of its runner only.
const autres = (process.env["PW_NAVIGATEURS"] ?? "").split(",").map((x) => x.trim());
// The writing (ecritures*.spec.ts) is checked in Firefox too, always: it is where a font that comes late showed first. In the
// CI it is the runner’s own Firefox, whose path PW_FIREFOX gives (moz-firefox looks for a snap on Linux).
const firefoxDuRunner = process.env["PW_FIREFOX"];
// Firefox keeps a page left whole in memory and shows it again without loading it, which its driver takes for a load that
// never ends: that memory is off, as it already is in the other two browsers under test.
const SANS_PAGE_GARDEE = { firefoxUserPrefs: { "browser.sessionhistory.max_total_viewers": 0 } };
// The references of the pictures of the pages, made from main in the same CI run, never kept in the repository.
const REFERENCES = process.env["PW_REFERENCES"];

export default defineConfig({
  testDir: "./e2e-site",
  outputDir: "./test-results",
  ...(REFERENCES ? { snapshotPathTemplate: `${REFERENCES}/{projectName}/{arg}{ext}` } : {}),
  fullyParallel: true,
  forbidOnly: Boolean(process.env["CI"]),
  retries: process.env["CI"] ? 1 : 0,
  reporter: process.env["CI"] ? [["github"], ["list"]] : "list",
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: "retain-on-failure" },
  // After the tests, the made-up state leaves the machine's temporary folder.
  globalTeardown: "./e2e-site/nettoyage.ts",
  webServer: {
    // Next's data cache (.next/cache/fetch-cache) outlives a build and keeps etat.json an hour under the account's name:
    // it is emptied first, so that the server reads this run's made-up state, never an earlier one.
    command: [
      `node -e "require('node:fs').rmSync('.next/cache/fetch-cache', { recursive: true, force: true })"`,
      `npx tsx scripts/donnees-essai.ts "${DONNEES_ESSAI}"`,
      "npm run build",
      "npm run start",
    ].join(" && "),
    url: `http://127.0.0.1:${PORT}`,
    // PW_SERVEUR_EXISTANT=1: a server already started on the port (same env, same build) is kept, to try one test over and over.
    reuseExistingServer: process.env["PW_SERVEUR_EXISTANT"] === "1",
    timeout: 300_000,
    env: {
      SITE_PUBLIC: "open",
      SITE_INDEXING: "open",
      // A made-up publisher's name (e2e-site/site.spec.ts checks it is on the legal notices only).
      EDITEUR_NOM: "Camille Exemple",
      SOVERMAP_GITHUB_OWNER: "exemple",
      SOVERMAP_DONNEES_LOCALES: DONNEES_ESSAI,
    },
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Edge"], channel } },
    { name: "pixel-7", testIgnore: /ecritures/, use: { ...devices["Pixel 7"], channel } },
    {
      name: "ecritures-firefox",
      testMatch: /ecritures.*\.spec\.ts/,
      use: {
        ...devices["Desktop Firefox"],
        channel: "moz-firefox",
        ...(firefoxDuRunner ? { launchOptions: { executablePath: firefoxDuRunner } } : {}),
      },
    },
    ...(autres.includes("firefox")
      ? [
          {
            name: "firefox",
            use: { ...devices["Desktop Firefox"], channel: "moz-firefox", launchOptions: SANS_PAGE_GARDEE },
          },
          {
            name: "firefox-tel",
            use: {
              ...devices["Desktop Firefox"],
              channel: "moz-firefox",
              launchOptions: SANS_PAGE_GARDEE,
              viewport: { width: 412, height: 915 },
              hasTouch: true,
            },
          },
        ]
      : []),
    ...(autres.includes("webkit")
      ? [
          { name: "webkit", use: { ...devices["Desktop Safari"] } },
          { name: "webkit-tel", use: { ...devices["iPhone 15"] } },
        ]
      : []),
  ],
});
