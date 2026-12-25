import type { SiegeDit } from "@/lib/i18n/sieges";

/** A seat in a table: the accent when it is outside the European Union, which its words always say; grey when not known. */
export function Siege({ siege }: { siege: SiegeDit }) {
  return <b className={siege.horsUE ? "hors-ue" : siege.connu ? undefined : "z"}>{siege.texte}</b>;
}
