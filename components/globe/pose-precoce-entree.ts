// The entry of the inline script (scripts/globe-pose-precoce.ts bundles it): it runs where the script stands, at the end of the
// globe's box.
import { demanderLaCarte } from "./carte";
import { poserLePoster } from "./pose-precoce";

const script = document.currentScript;
const boite = script?.parentElement;
if (boite instanceof HTMLElement) poserLePoster(boite);
demanderLaCarte();
