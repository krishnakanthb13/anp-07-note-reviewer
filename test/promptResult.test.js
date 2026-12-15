import { toScalar, toArray } from "../lib/utils/promptResult.js";

describe("toScalar", () => {
  test("returns the first array element", () => {
    expect(toScalar(["created"])).toBe("created");
    expect(toScalar(["a", "b"])).toBe("a");
  });

  test("returns non-array values unchanged", () => {
    expect(toScalar("created")).toBe("created");
    expect(toScalar(5)).toBe(5);
    expect(toScalar(undefined)).toBeUndefined();
    expect(toScalar(null)).toBeNull();
  });

  test("returns undefined for an empty array", () => {
    expect(toScalar([])).toBeUndefined();
  });
});

describe("toArray", () => {
  test("returns arrays unchanged (same reference)", () => {
    const arr = ["a", "b"];
    expect(toArray(arr)).toBe(arr);
  });

  test("wraps scalar values", () => {
    expect(toArray("a")).toEqual(["a"]);
    expect(toArray(5)).toEqual([5]);
    expect(toArray(undefined)).toEqual([undefined]);
  });
});
