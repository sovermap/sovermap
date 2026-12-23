"use client";

import type { ReactNode } from "react";
import { FormulaireComparer } from "@/components/comparer/FormulaireComparer";
import { CoqueVue } from "@/components/coque/CoqueVue";
import { Deplier } from "@/components/pli/Deplier";
import { CoucheLue } from "@/components/radiographie/CoucheLue";
import { FiltreListe } from "@/components/societes/FiltreListe";
import { OutilsTableau } from "@/components/societes/OutilsTableau";
import type { Langue } from "@/lib/i18n/langue";
import { Clics } from "./Clics";
import { Geste } from "./Geste";
import { AttendreLaPage, AttendreLesPolices, FinDePage } from "./PageEntiere";
import { Prechargement } from "./Prechargement";

/**
 * The document of every page: what its language's root layout (app/(fr)/layout.tsx, app/(en)/en/layout.tsx) and the global
 * 404 page (app/global-not-found.tsx) share. In its <head>, the tags that are the same everywhere: the name that the browsers
 * and the engines read for the site itself, the commit it was built from, the card of a shared link, the logo
 * (lib/design/logo.ts, drawn by scripts/design/icones.ts, served from public/ at stable addresses). A page's own tags
 * are written by its shell (components/entete/EnTete.tsx).
 */
export function Document({
  langue,
  polices,
  version,
  children,
}: {
  langue: Langue;
  /** The classes that declare the site's fonts (app/fonts.ts). */
  polices: string;
  /** The commit of the build (lib/site.ts): given by the server, so that the site's code does not change with each one. */
  version: string;
  children: ReactNode;
}) {
  return (
    <html lang={langue} className={polices}>
      {/* eslint-disable-next-line @next/next/no-head-element -- the document of the App Router's root layouts */}
      <head>
        <AttendreLaPage />
        <meta name="application-name" content="Sovermap" />
        <meta name="sovermap-version" content={version} />
        <meta name="twitter:card" content="summary_large_image" />
        {/* The PNG for Google Search, which reads no SVG icon; the browsers take the SVG, given after it. */}
        <link rel="icon" href="/icon-96.png" sizes="96x96" type="image/png" />
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180" type="image/png" />
      </head>
      <body>
        <AttendreLesPolices />
        {children}
        <FinDePage />
        <Geste />
        <Prechargement />
        <Clics />
      </body>
    </html>
  );
}

/**
 * The shell of the pages and the light pieces they are made of: their code comes with the document. Left to each page, it
 * would be a file of a few hundred bytes that the browser learns of by reading the page's answer, after a click: one more
 * trip to the server, for each kind of page, before anything is shown. What weighs is asked for apart, at the intent: the
 * map (components/territoires/charger-carte.ts), the search (components/coque/charger-recherche.ts), the globe.
 */
Document.pieces = [CoqueVue, Deplier, OutilsTableau, FiltreListe, CoucheLue, FormulaireComparer];
