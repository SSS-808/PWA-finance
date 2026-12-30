import { describe, expect, it } from "vitest";
import { IDS_PER_REQUEST, inBatches } from "./batches";

describe("inBatches", () => {
  it("gives no batches for an empty list", () => {
    expect(inBatches([])).toEqual([]);
  });

  it("keeps every item once and in order", () => {
    expect(inBatches([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(inBatches([1, 2, 3, 4], 2)).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });

  it("never puts more ids in one request than the web address can hold", () => {
    const sizes = inBatches(Array.from({ length: 300 }, (_, i) => i)).map(
      (batch) => batch.length,
    );
    expect(sizes).toEqual([IDS_PER_REQUEST, IDS_PER_REQUEST, IDS_PER_REQUEST]);
  });
});
