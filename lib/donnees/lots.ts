// Work done in batches: the same task for many items, a few at a time, each failure kept in its place. Pure.

/**
 * Runs `tache` on each item, at most `concurrence` at a time, and settles every one: the results come in the items'
 * order, a failure is a « rejected » result, never an exception that cancels the others.
 */
export async function enLots<A, R>(
  items: readonly A[],
  concurrence: number,
  tache: (item: A) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> {
  const resultats: PromiseSettledResult<R>[] = new Array<PromiseSettledResult<R>>(items.length);
  let suivant = 0;
  const ouvrier = async () => {
    for (let i = suivant++; i < items.length; i = suivant++) {
      const item = items[i] as A;
      try {
        resultats[i] = { status: "fulfilled", value: await tache(item) };
      } catch (raison: unknown) {
        resultats[i] = { status: "rejected", reason: raison };
      }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(concurrence, items.length)) }, ouvrier));
  return resultats;
}
