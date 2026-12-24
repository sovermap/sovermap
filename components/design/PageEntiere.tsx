// A page shows itself whole: the browser paints nothing until it has read the page down to its end
// (`rel="expect"`, in the head), instead of the header first and the rest a moment later. Where a browser does not know
// it, the page paints as before. Proven by e2e-site/arrivee.spec.ts.
const FIN = "fin-de-page";

/** In the <head> of every root layout. */
export function AttendreLaPage() {
  return <link rel="expect" href={`#${FIN}`} blocking="render" />;
}

// Its fonts too: the page stays unseen until they are there, 3 s at most (a font that has not come by then is waited for
// by its own words, app/fonts.ts). So no word is ever drawn in another font, and nothing arrives after the page, in every
// browser. One letter may ask for a file more (« Č » is in the second half of the fonts), which the browser only learns by
// laying the page out: it is laid out unseen, once read to its end, and a font still on its way then is waited for too
// (after a click: components/pli/polices.tsx).
// Without JavaScript nothing is hidden.
const ATTENDRE_LES_POLICES = `(()=>{var h=document.documentElement,f=document.fonts;if(!f||!f.load)return;h.setAttribute("data-polices","");var fin=function(){h.removeAttribute("data-polices")};Promise.all(["500 1em titre","600 1em titre","400 1em texte","400 1em mono","500 1em mono"].map(function(p){return f.load(p)}).concat(new Promise(function(r){window.__finDePage=r}))).then(function(){void document.body.offsetHeight;if(f.status==="loading")return f.ready}).then(fin,fin);setTimeout(fin,3000)})()`;

/** First in the <body> of every root layout: run after the stylesheets, which declare the fonts. */
export function AttendreLesPolices() {
  return <script dangerouslySetInnerHTML={{ __html: ATTENDRE_LES_POLICES }} />;
}

/** After the page, in the <body>. */
export function FinDePage() {
  return (
    <>
      <span id={FIN} hidden />
      <script dangerouslySetInnerHTML={{ __html: "window.__finDePage&&__finDePage()" }} />
    </>
  );
}
