// Frames per second of the 3D, in real time (the films run on a virtual clock and say nothing of speed): Edge without
// any window, GPU through Direct3D 11; computer 1707 × 799 at scale 1.5; phone: Pixel 9 profile, processor × 4.
// The globe is turned to and fro for 12 s once the scene is ready (nothing is drawn at rest): by the mouse on the computer,
// by a finger on the phone. The adaptive pixel density stays on, as for a visitor.
//   npx tsx scripts/design/fps.ts <chemin>...        (pages that carry the globe)
import { APPAREILS, adresse, attendreGlobe, ecrireMesures, lancerEdge, type Appareil } from "./commun";

const PAGES = process.argv.slice(2);
if (PAGES.length === 0) throw new Error("donner au moins une page qui porte le globe, par exemple /");
const navigateur = await lancerEdge();
const mediane = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] ?? 0;
const sortie: Record<string, Record<Appareil, { mediane: number; min: number; densite: number }>> = {};
let gpu = "";
for (const chemin of PAGES) {
  const r = {} as Record<Appareil, { mediane: number; min: number; densite: number }>;
  for (const appareil of ["ordinateur", "telephone"] as Appareil[]) {
    const ctx = await navigateur.newContext(APPAREILS[appareil]);
    const page = await ctx.newPage();
    const cdp = appareil === "telephone" ? await ctx.newCDPSession(page) : null;
    await cdp?.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.goto(adresse(chemin), { waitUntil: "load" });
    if (!gpu)
      gpu = await page.evaluate(() => {
        const gl = document.createElement("canvas").getContext("webgl2");
        const ext = gl?.getExtension("WEBGL_debug_renderer_info");
        return ext && gl ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "inconnu";
      });
    await attendreGlobe(page);
    // The scene stops drawing off screen (on a phone it starts below the first screen): bring it into view first.
    await page.locator(".scene").scrollIntoViewIfNeeded();
    // What the window shows of the planet: a drag beside it turns nothing.
    const s = (await page.locator(".scene").boundingBox())!;
    const a = (await page.locator(".affiche").boundingBox())!;
    const gauche = Math.max(s.x, a.x);
    const b = { x: gauche, width: Math.min(s.x + s.width, a.x + a.width) - gauche };
    const y = a.y + (Math.min(a.y + a.height, s.y + s.height) - a.y) * 0.7;
    const doigt = (type: "touchStart" | "touchMove" | "touchEnd", x?: number) =>
      cdp?.send("Input.dispatchTouchEvent", { type, touchPoints: x === undefined ? [] : [{ x, y }] });
    const fin = Date.now() + 12000;
    while (Date.now() < fin) {
      const depart = b.x + b.width / 4;
      if (cdp) await doigt("touchStart", depart);
      else {
        await page.mouse.move(depart, y);
        await page.mouse.down();
      }
      // To the right then back, in small steps, as a hand does.
      for (let i = 1; i <= 60; i += 1) {
        const x = depart + ((i <= 30 ? i : 60 - i) / 30) * (b.width / 2);
        await (cdp ? doigt("touchMove", x) : page.mouse.move(x, y));
      }
      await (cdp ? doigt("touchEnd") : page.mouse.up());
    }
    const m = await page.evaluate(
      () => (window as unknown as { __sovermap3d: { fps: number[]; dpr: number } }).__sovermap3d,
    );
    // The first second includes the start of the scene: left out.
    const valeurs = m.fps.slice(1);
    r[appareil] = { mediane: mediane(valeurs), min: Math.min(...valeurs), densite: m.dpr };
    await ctx.close();
  }
  sortie[chemin] = r;
  console.log(
    `${chemin} : ordinateur ${r.ordinateur.mediane} images/s (au plus bas ${r.ordinateur.min}, densité ${r.ordinateur.densite}) ; téléphone ${r.telephone.mediane} (au plus bas ${r.telephone.min}, densité ${r.telephone.densite})`,
  );
}
await navigateur.close();
ecrireMesures("fps.json", { gpu, resultats: sortie });
console.log(`rendu WebGL : ${gpu}`);
