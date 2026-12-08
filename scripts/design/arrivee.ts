// The arrival of the home page, image by image (B.1 of chantier 5): frames taken by the browser itself from before the
// navigation, resampled at 30 images per second, at the real size of the window. For each image: is the figure there,
// is the globe there, and the mean luma of the globe's disc. The globe must be whole from its first image: no later
// image may drift from it (the swing is suspended for the measure, window.__sovermapSansDerive).
//   npx tsx scripts/design/arrivee.ts <ordinateur|telephone> [chemin] [--film film.mp4] [--images dossier] [--duree 3] [--lent]
// --lent (a slow phone network and processor) goes last: placed first, it would take the device's name as its value.
// On the local production build (ORIGINE, by default http://localhost:3101).
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { devices } from "@playwright/test";
import { AIDE_TSX, ecrireMesures, fr, lancerEdge, option, ORIGINE, positionnels } from "./commun";

const [appareil = "ordinateur", chemin = "/"] = positionnels();
const duree = Number(option("duree") ?? 3);
const film = option("film");
const images = option("images");
const CADENCE = 30;
const contexte =
  appareil === "telephone" ? { ...devices["Pixel 7"]! } : { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 };
const echelle = contexte.deviceScaleFactor ?? 1;

type Image = { t: number; data: string };
type Zone = { x: number; y: number; l: number; h: number };

const navigateur = await lancerEdge();
const page = await (await navigateur.newContext(contexte)).newPage();
await page.addInitScript(
  `${AIDE_TSX} window.__sovermapQualiteFixe = true; window.__sovermapSansDerive = true;`,
);
// On a phone the globe is under the first screen: scroll to it before anything shows, so that its arrival is filmed.
if (appareil === "telephone")
  await page.addInitScript(
    `document.addEventListener("DOMContentLoaded", () => document.querySelector(".scene")?.scrollIntoView({ block: "center", behavior: "instant" }));`,
  );
const cdp = await page.context().newCDPSession(page);
// --lent: a slow mobile network (1.6 Mbit/s, 150 ms) and a processor four times slower.
if (process.argv.includes("--lent")) {
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 94_000 });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
}
const recues: Image[] = [];
cdp.on("Page.screencastFrame", (f) => {
  recues.push({ t: (f.metadata.timestamp ?? 0) * 1000, data: f.data });
  void cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
});
const taille = page.viewportSize() ?? { width: 1920, height: 1080 };
await cdp.send("Page.startScreencast", {
  format: "png",
  maxWidth: Math.round(taille.width * echelle),
  maxHeight: Math.round(taille.height * echelle),
  everyNthFrame: 1,
});
const depart = Date.now();
await page.goto(`${ORIGINE}${chemin}`, { waitUntil: "commit" });
const scene = page.locator(".scene");
await scene.waitFor({ state: "attached" });
await page.waitForTimeout(duree * 1000 + 500);
await cdp.send("Page.stopScreencast");

const zones = await page.evaluate(() => {
  const z = (s: string) => {
    const r = document.querySelector(s)?.getBoundingClientRect();
    return r ? { x: r.x, y: r.y, l: r.width, h: r.height } : null;
  };
  const m = (window as unknown as { __sovermap3d?: { etat?: () => { distance: number } } }).__sovermap3d;
  return { scene: z(".scene"), chiffre: z(".chiffre-titre"), distance: m?.etat?.().distance ?? null };
});
if (!zones.scene) throw new Error("scène introuvable");
// The sphere's disc inside the box: the camera's field of view (35°) and its distance give its radius.
const d = zones.distance ?? 3.7;
const demi = Math.min(zones.scene.l, zones.scene.h) / 2;
const rayon = (demi / (Math.sqrt(d * d - 1) * Math.tan((35 / 2) * (Math.PI / 180)))) * 0.96;
const disque = { x: zones.scene.x + zones.scene.l / 2, y: zones.scene.y + zones.scene.h / 2, r: rayon };

// Resampled at 30 images per second from the first received image (the page before the navigation).
recues.sort((a, b) => a.t - b.t);
const origineT = recues[0]?.t ?? depart;
const suite: Image[] = [];
for (let i = 0, k = 0; i <= (duree + 0.5) * CADENCE; i += 1) {
  const t = origineT + (i * 1000) / CADENCE;
  while (k + 1 < recues.length && recues[k + 1]!.t <= t) k += 1;
  suite.push({ t: t - origineT, data: recues[k]!.data });
}

const lecteur = await (await navigateur.newContext()).newPage();
await lecteur.addInitScript(AIDE_TSX);
await lecteur.goto("about:blank");
await lecteur.evaluate(AIDE_TSX);
const mesurer = (data: string, disqueZone: typeof disque, chiffre: Zone | null) =>
  lecteur.evaluate(
    async ({ data, disqueZone, chiffre, largeur }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${data}`;
      await img.decode();
      // The browser's images may be smaller than the screen's pixels: the scale is the image's own.
      const echelle = img.width / largeur;
      const c = new OffscreenCanvas(img.width, img.height);
      const g = c.getContext("2d", { willReadFrequently: true })!;
      g.drawImage(img, 0, 0);
      const luma = (p: Uint8ClampedArray, i: number) => 0.2126 * p[i]! + 0.7152 * p[i + 1]! + 0.0722 * p[i + 2]!;
      const { x, y, r } = disqueZone;
      const x0 = Math.max(0, Math.round((x - r) * echelle));
      const y0 = Math.max(0, Math.round((y - r) * echelle));
      const x1 = Math.min(img.width, Math.round((x + r) * echelle));
      const y1 = Math.min(img.height, Math.round((y + r) * echelle));
      let somme = 0;
      let n = 0;
      if (x1 > x0 && y1 > y0) {
        const p = g.getImageData(x0, y0, x1 - x0, y1 - y0).data;
        for (let j = 0; j < y1 - y0; j += 2)
          for (let i = 0; i < x1 - x0; i += 2) {
            const dx = (x0 + i) / echelle - x;
            const dy = (y0 + j) / echelle - y;
            if (dx * dx + dy * dy > r * r) continue;
            somme += luma(p, (j * (x1 - x0) + i) * 4);
            n += 1;
          }
      }
      // The figure is there when its box holds dark ink.
      let encre = 0;
      if (chiffre) {
        const cx = Math.max(0, Math.round(chiffre.x * echelle));
        const cy = Math.max(0, Math.round(chiffre.y * echelle));
        const cl = Math.min(img.width - cx, Math.round(chiffre.l * echelle));
        const ch = Math.min(img.height - cy, Math.round(chiffre.h * echelle));
        if (cl > 0 && ch > 0) {
          const p = g.getImageData(cx, cy, cl, ch).data;
          for (let i = 0; i < p.length; i += 4) if (luma(p, i) < 90) encre += 1;
        }
      }
      return { disque: n > 0 ? somme / n : null, encre };
    },
    { data, disqueZone, chiffre, largeur: taille.width },
  );

const mesures: { t: number; disque: number | null; encre: number }[] = [];
const cache = new Map<string, { disque: number | null; encre: number }>();
for (const im of suite) {
  const m = cache.get(im.data) ?? (await mesurer(im.data, disque, zones.chiffre));
  cache.set(im.data, m);
  mesures.push({ t: im.t, ...m });
}

// The page's ground is light (#D7DADD, luma 218); a globe makes its disc clearly darker.
const premiere = mesures.findIndex((m) => m.disque !== null && m.disque < 190);
const premierChiffre = mesures.findIndex((m) => m.encre > 50);
const apres = premiere < 0 ? [] : mesures.slice(premiere).map((m) => m.disque ?? 0);
const reference = apres[0] ?? 0;
const ecart = apres.length ? Math.max(...apres.map((v) => Math.abs(v - reference))) : null;

console.log(`${appareil} ${chemin} : ${recues.length} images reçues, ${suite.length} à ${CADENCE}/s`);
console.log(`chiffre vu à l'image ${premierChiffre} ; globe vu à l'image ${premiere}`);
console.log(
  premiere < 0
    ? "globe jamais vu"
    : `luminosité du disque : première ${fr(reference, 1)}, min ${fr(Math.min(...apres), 1)}, max ${fr(Math.max(...apres), 1)}, écart maximal ${fr(ecart ?? 0, 1)} / 255`,
);
ecrireMesures(`arrivee-${appareil}.json`, { appareil, chemin, premierChiffre, premiere, reference, ecart, disque, mesures });

const ecrireImages = (dossier: string, liste: Image[], prefixe: number) => {
  mkdirSync(dossier, { recursive: true });
  liste.forEach((im, i) =>
    writeFileSync(path.join(dossier, `image-${String(prefixe + i).padStart(4, "0")}.png`), Buffer.from(im.data, "base64")),
  );
};
if (images) ecrireImages(images, suite, 0);
if (film) {
  const dossier = mkdtempSync(path.join(tmpdir(), "arrivee-"));
  try {
    ecrireImages(dossier, suite, 0);
    const r = spawnSync(
      "ffmpeg",
      ["-hide_banner", "-loglevel", "error", "-y", "-framerate", String(CADENCE), "-i", path.join(dossier, "image-%04d.png"),
        "-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", film],
      { stdio: "inherit" },
    );
    if (r.status !== 0) throw new Error(`ffmpeg ${r.status}`);
    console.log(`film : ${film}`);
  } finally {
    rmSync(dossier, { recursive: true, force: true });
  }
}
await navigateur.close();
