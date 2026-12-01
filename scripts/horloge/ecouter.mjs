// The clock's own log (docs/robot.md, « L'horloge »; the fresh review of PR 17: no other way to read it, wrangler being
// refused): a tail of the Worker sovermap-horloge alone, by Cloudflare's API (the « Workers Tail » permission of
// CLOUDFLARE_WORKERS_TOKEN, never shown), for some minutes; it prints each turn's outcome and the Worker's own lines,
// which name workflows and counts, never a secret nor an address. The tail is deleted at the end.
//   node --env-file=.env.local scripts/horloge/ecouter.mjs [minutes, 20 by default, 60 at most]
const NOM = "sovermap-horloge";
const API = "https://api.cloudflare.com/client/v4";
const jeton = process.env.CLOUDFLARE_WORKERS_TOKEN ?? "";
const minutes = Math.min(60, Math.max(1, Number(process.argv[2] ?? "20") || 20));

async function compte() {
  const donne = process.env.CLOUDFLARE_ACCOUNT_ID ?? "";
  if (/^[0-9a-f]{32}$/.test(donne)) return donne;
  const r = await fetch(`${API}/zones?name=sovermap.com`, {
    headers: { Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN ?? ""}` },
  });
  const id = (await r.json().catch(() => null))?.result?.[0]?.account?.id ?? "";
  if (!/^[0-9a-f]{32}$/.test(id)) throw new Error(`compte introuvable (zone : HTTP ${r.status})`);
  return id;
}

if (jeton === "") {
  console.log("horloge : CLOUDFLARE_WORKERS_TOKEN absent ; rien n'est fait");
  process.exit(1);
}
const id = await compte();
const script = `${API}/accounts/${id}/workers/scripts/${NOM}`;
const cree = await fetch(`${script}/tails`, { method: "POST", headers: { Authorization: `Bearer ${jeton}` } });
const queue = (await cree.json().catch(() => null))?.result;
if (!queue?.url || !queue?.id) {
  console.log(`écoute : HTTP ${cree.status}, refusée`);
  process.exit(1);
}
console.log(`écoute ouverte pour ${minutes} min (HTTP ${cree.status})`);
const ws = new WebSocket(queue.url, "trace-v1");
const heure = (t) => (Number.isFinite(t) ? new Date(t).toISOString().slice(11, 19) : "?");
ws.addEventListener("message", async (m) => {
  try {
    const texte = typeof m.data === "string" ? m.data : await new Response(m.data).text();
    const e = JSON.parse(texte);
    const tour = e.event?.scheduledTime ?? e.eventTimestamp;
    console.log(`tour de ${heure(tour)} UTC : ${e.outcome ?? "?"}`);
    for (const l of e.logs ?? [])
      console.log(
        `  ${[]
          .concat(l.message ?? [])
          .join(" ")
          .slice(0, 300)}`,
      );
    for (const x of e.exceptions ?? [])
      console.log(`  exception : ${String(x.name ?? "")} ${String(x.message ?? "").slice(0, 200)}`);
  } catch {
    console.log("  (un message illisible)");
  }
});
ws.addEventListener("error", () => console.log("écoute : erreur de la connexion"));
await new Promise((resolve) => setTimeout(resolve, minutes * 60_000));
ws.close();
const fin = await fetch(`${script}/tails/${queue.id}`, {
  method: "DELETE",
  headers: { Authorization: `Bearer ${jeton}` },
});
console.log(`écoute fermée (HTTP ${fin.status})`);
