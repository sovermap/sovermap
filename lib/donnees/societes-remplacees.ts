// The operators that the tables name differently since their identity was proven better: the page of the old key leads to the
// one that took its place on the days it serves nothing itself (components/pages/Societe.tsx), and a past day of the
// journal that names a key the table no longer holds is read with it (lib/journal-phrases.ts). The past days' files never
// change.
export const REMPLACEES: ReadonlyMap<string, string> = new Map([
  ["cloudflare-london-llc", "cloudflare-inc"],
  ["f5-networks-sarl", "f5-inc"],
  ["incapsula-inc", "imperva-inc"],
  ["nsone-inc", "ibm"],
  ["orange-tunisie", "orange"],
  ["xserver-inc", "xserver-networks"],
]);
