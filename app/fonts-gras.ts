import localFont from "next/font/local";

// The bold of the monospace: the layer numbers of a Radiographie and the dates of the Quality page. Declared apart from
// app/fonts.ts, so that the components that write them bring it, preloaded, to their own pages only: there from the first
// paint where it is used, and no byte elsewhere. Same family « mono » and same rules as the others.
export const monoFort = localFont({
  src: [{ path: "./fonts/ibm-plex-mono-latin-500-normal.woff2", weight: "500" }],
  variable: "--police-mono-fort",
  display: "block",
  declarations: [
    { prop: "font-family", value: "mono" },
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
    },
  ],
});
