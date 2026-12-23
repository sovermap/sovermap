"use client";

// The code that runs in the browser on the home page alone, under one name: the page takes its pieces from here (Atlas.tsx),
// and a click that opens the page asks for the very same files, in the same trip as the page itself
// (components/design/preparer.ts). Taken from their own modules, they would be cut into other files, and received twice.
export { Globe } from "@/components/globe/Globe";
export { Recherche } from "@/components/recherche/Recherche";
export { CommentLireGlobe } from "./CommentLireGlobe";
