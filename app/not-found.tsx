// The root's « not found », which nobody sees: each language answers its own (app/(fr)/not-found.tsx,
// app/(en)/en/not-found.tsx), and an address that no route serves gets the global one (app/global-not-found.tsx). Without
// this file, Next.js puts its own page here, in English, and copies it three times into each of the 4,600 pages prepared
// at build (docs/quotas.md).
export default function NotFound() {
  return null;
}
