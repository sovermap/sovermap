// The hand drawn in the films (chantier 6, round 3): a recorded page never shows the pointer, so a hover or a drag could not
// be seen. This script, added to the page before it loads (like horloge.ts), draws one element over it: an arrow at the
// mouse's place (pressed, it shrinks), or, for a finger, a soft disc that stays about 0.4 s after the finger lifts. It is
// fixed, above everything, never takes a pointer event, and exists in the films only. The place survives a change of page
// (sessionStorage). The disc's life is counted on requestAnimationFrame, which the virtual clock advances image by image.
export const CURSEUR = `(() => {
  let el = null, fleche = null, doigt = null, x = -50, y = -50, enfonce = false, fin = 0;
  try { const m = JSON.parse(sessionStorage.getItem("__curseur") || "null"); if (m) { x = m[0]; y = m[1]; } } catch {}
  const creer = () => {
    if (el || !document.documentElement) return;
    el = document.createElement("div");
    el.setAttribute("aria-hidden", "true");
    el.style.cssText = "position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;will-change:transform";
    fleche = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    fleche.setAttribute("width", "26"); fleche.setAttribute("height", "26"); fleche.setAttribute("viewBox", "0 0 26 26");
    fleche.style.cssText = "position:absolute;left:0;top:0;display:none;filter:drop-shadow(0 1px 1.5px rgba(0,0,0,.35));transform-origin:3px 3px";
    fleche.innerHTML = '<path d="M3 2 L3 20 L7.6 15.6 L11 23 L14 21.7 L10.7 14.4 L17 14.2 Z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/>';
    doigt = document.createElement("div");
    doigt.style.cssText = "position:absolute;left:-26px;top:-26px;width:52px;height:52px;border-radius:50%;display:none;background:rgba(31,69,176,.22);border:2px solid rgba(31,69,176,.7);box-sizing:border-box";
    el.append(fleche, doigt);
    document.documentElement.append(el);
    place();
  };
  const place = () => { if (el) el.style.transform = "translate3d(" + x + "px," + y + "px,0)"; };
  const surPointeur = (e) => {
    creer();
    x = e.clientX; y = e.clientY;
    try { sessionStorage.setItem("__curseur", JSON.stringify([x, y])); } catch {}
    const tactile = e.pointerType === "touch";
    if (e.type === "pointerdown") enfonce = true;
    if (e.type === "pointerup" || e.type === "pointercancel") enfonce = false;
    if (tactile) {
      fleche.style.display = "none"; doigt.style.display = "block";
      doigt.style.transform = "scale(" + (enfonce ? 0.8 : 1) + ")";
      fin = enfonce ? Infinity : performance.now() + 450;
      suivre();
    } else {
      doigt.style.display = "none"; fleche.style.display = "block";
      fleche.style.transform = "scale(" + (enfonce ? 0.82 : 1) + ")";
    }
    place();
  };
  const suivre = () => requestAnimationFrame(() => { if (performance.now() > fin && doigt) doigt.style.display = "none"; else if (fin !== 0) suivre(); });
  for (const t of ["pointermove", "pointerdown", "pointerup", "pointercancel"]) window.addEventListener(t, surPointeur, { capture: true, passive: true });
  document.addEventListener("DOMContentLoaded", () => { creer(); if (x > -50) { fleche.style.display = "block"; place(); } });
})();`;
