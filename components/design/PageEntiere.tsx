// A page shows itself whole (chantier 7, E.2): the browser paints nothing until it has read the page down to its end
// (`rel="expect"`, in the head), instead of the header first and the rest a moment later. Where a browser does not know
// it, the page paints as before. Proven by e2e-site/arrivee.spec.ts.
const FIN = "fin-de-page";

/** In the <head> of every root layout. */
export function AttendreLaPage() {
  return <link rel="expect" href={`#${FIN}`} blocking="render" />;
}

/** After the page, in the <body>. */
export function FinDePage() {
  return <span id={FIN} hidden />;
}
