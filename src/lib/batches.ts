// The database API reads filters from the web address, which fits about 200 ids, so long lists go in parts
export const IDS_PER_REQUEST = 100;

export function inBatches<Item>(
  items: readonly Item[],
  size = IDS_PER_REQUEST,
): Item[][] {
  const batches: Item[][] = [];
  for (let start = 0; start < items.length; start += size) {
    batches.push(items.slice(start, start + size));
  }
  return batches;
}
