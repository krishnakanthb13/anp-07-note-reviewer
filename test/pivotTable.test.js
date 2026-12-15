import {
  buildPivotTable,
  generatePivotMarkdownTable,
} from "../lib/utils/pivotTable.js";

const note = (date, field = "created") => ({ [field]: date });

describe("buildPivotTable — Happy Path", () => {
  test("buckets counts by month and year", () => {
    const notes = [
      note("2023-01-15T12:00:00Z"),
      note("2024-01-15T12:00:00Z"),
      note("2024-01-20T12:00:00Z"),
      note("2024-02-15T12:00:00Z"),
    ];
    expect(buildPivotTable(notes, "created")).toEqual({
      1: { 2023: 1, 2024: 2 },
      2: { 2024: 1 },
    });
  });

  test("buckets by the requested date field", () => {
    const notes = [
      { created: "2020-05-15T12:00:00Z", updated: "2024-06-15T12:00:00Z" },
    ];
    expect(buildPivotTable(notes, "updated")).toEqual({ 6: { 2024: 1 } });
    expect(buildPivotTable(notes, "created")).toEqual({ 5: { 2020: 1 } });
  });
});

describe("buildPivotTable — Edge Cases", () => {
  test("returns an empty matrix for no notes", () => {
    expect(buildPivotTable([], "created")).toEqual({});
  });

  // Regression (BUG-15): invalid dates must not create a "NaN" bucket
  test("skips notes with unparseable or missing dates", () => {
    const matrix = buildPivotTable(
      [
        note("not-a-date"),
        { created: undefined },
        note("2024-01-15T12:00:00Z"),
      ],
      "created",
    );
    expect(Object.keys(matrix)).toEqual(["1"]);
    expect(matrix).toEqual({ 1: { 2024: 1 } });
  });
});

describe("generatePivotMarkdownTable — Happy Path", () => {
  test("renders the exact month x year markdown table", () => {
    const pivot = { 1: { 2023: 1, 2024: 2 }, 6: { 2023: 1 } };
    const expected =
      "| Month | 2023 | 2024 |\n" +
      "|-------|---|---|\n" +
      "| Jan_1 | 1 | 2 |\n" +
      "| Feb_2 | 0 | 0 |\n" +
      "| Mar_3 | 0 | 0 |\n" +
      "| Apr_4 | 0 | 0 |\n" +
      "| May_5 | 0 | 0 |\n" +
      "| Jun_6 | 1 | 0 |\n" +
      "| Jul_7 | 0 | 0 |\n" +
      "| Aug_8 | 0 | 0 |\n" +
      "| Sep_9 | 0 | 0 |\n" +
      "| Oct_10 | 0 | 0 |\n" +
      "| Nov_11 | 0 | 0 |\n" +
      "| Dec_12 | 0 | 0 |\n";
    expect(generatePivotMarkdownTable(pivot)).toBe(expected);
  });

  // Regression (EDGE-10): years are ordered numerically
  test("orders year columns numerically, not lexicographically", () => {
    const out = generatePivotMarkdownTable({ 1: { 999: 1, 1000: 1 } });
    expect(out.split("\n")[0]).toBe("| Month | 999 | 1000 |");
  });
});

describe("generatePivotMarkdownTable — Edge Cases", () => {
  // Regression (BUG-16): an empty pivot must not produce a malformed table
  test("returns a friendly message for an empty pivot", () => {
    expect(generatePivotMarkdownTable({})).toBe(
      "_No notes found for the selected date field._",
    );
  });

  test("returns the same message when month buckets have no years", () => {
    expect(generatePivotMarkdownTable({ 1: {}, 2: {} })).toBe(
      "_No notes found for the selected date field._",
    );
  });
});
